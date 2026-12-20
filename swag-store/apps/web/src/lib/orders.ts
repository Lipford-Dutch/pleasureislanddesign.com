import "server-only";
import { Prisma, type Order, type OrderStatus, type PaymentMethod } from "@prisma/client";
import { randomInt } from "node:crypto";
import { brand } from "@config/brand.config";
import { db, serializable, type Tx } from "./db";
import { HttpError } from "./http";
import { randomToken } from "./crypto";
import { computeQuote, type Fulfillment, type PricedLine, type Quote } from "./pricing";
import { canTransition, stockEffect } from "./order-state";
import type { CreateOrderInput, QuoteInput } from "./validation";
import { logger } from "./logger";

/** Load authoritative prices from the DB. Client never supplies a price. */
async function priceLines(tx: Tx, items: QuoteInput["items"]): Promise<PricedLine[]> {
  const variants = await tx.variant.findMany({
    where: { id: { in: items.map((i) => i.variantId) }, active: true, product: { active: true } },
    include: { product: { select: { name: true } } },
  });
  return items.map((i) => {
    const v = variants.find((x) => x.id === i.variantId);
    if (!v) throw new HttpError(409, "item_unavailable", "An item in your bag is no longer available.");
    const label = [v.product.name, v.color, v.size].filter(Boolean).join(" — ");
    return { variantId: v.id, sku: v.sku, name: label, unitPriceCents: v.priceCents, quantity: i.quantity };
  });
}

async function loadCoupon(tx: Tx, code?: string) {
  if (!code) return null;
  const c = await tx.coupon.findUnique({ where: { code } });
  if (!c || !c.active || c.expiresAt <= new Date() || (c.maxRedemptions != null && c.redemptions >= c.maxRedemptions)) {
    throw new HttpError(422, "coupon_invalid", "That promo code isn't valid or has expired.");
  }
  return c;
}

export async function quote(input: QuoteInput): Promise<Quote> {
  return db.$transaction(async (tx) => {
    const lines = await priceLines(tx, input.items);
    const coupon = await loadCoupon(tx, input.couponCode);
    return computeQuote({ lines, fulfillment: input.fulfillment as Fulfillment, zip: input.zip, state: input.state, coupon });
  });
}

/** Atomic reservation: succeeds only if on-hand minus reserved covers qty. Race-safe without locks. */
async function reserve(tx: Tx, variantId: string, qty: number) {
  const n = await tx.$executeRaw`
    UPDATE "Variant" SET "stockReserved" = "stockReserved" + ${qty}
    WHERE id = ${variantId} AND active = true AND "stockOnHand" - "stockReserved" >= ${qty}`;
  if (n !== 1) throw new HttpError(409, "out_of_stock", "Sorry — one of your items just sold out in that size or color.");
}

async function applyStock(tx: Tx, orderId: string, effect: ReturnType<typeof stockEffect>) {
  if (effect === "none") return;
  const items = await tx.orderItem.findMany({ where: { orderId } });
  for (const i of items) {
    if (effect === "commit") {
      await tx.$executeRaw`UPDATE "Variant" SET "stockReserved" = "stockReserved" - ${i.quantity}, "stockOnHand" = "stockOnHand" - ${i.quantity} WHERE id = ${i.variantId}`;
    } else if (effect === "release") {
      await tx.$executeRaw`UPDATE "Variant" SET "stockReserved" = GREATEST("stockReserved" - ${i.quantity}, 0) WHERE id = ${i.variantId}`;
    } else if (effect === "restock") {
      await tx.$executeRaw`UPDATE "Variant" SET "stockOnHand" = "stockOnHand" + ${i.quantity} WHERE id = ${i.variantId}`;
    }
  }
}

/** The single entry point for status changes: validates edge, compare-and-sets, moves stock, logs event. */
export async function transition(tx: Tx, orderId: string, from: OrderStatus, to: OrderStatus, actor: string, note?: string): Promise<void> {
  if (!canTransition(from, to)) throw new HttpError(409, "invalid_transition", `Cannot move order from ${from} to ${to}.`);
  const res = await tx.order.updateMany({
    where: { id: orderId, status: from },
    data: { status: to, ...(to === "PAID" || to === "COD_CONFIRMED" || to === "CANCELLED" ? { reservedUntil: null } : {}) },
  });
  if (res.count !== 1) throw new HttpError(409, "state_conflict", "Order changed while processing; please refresh.");
  await applyStock(tx, orderId, stockEffect(from, to));
  await tx.orderEvent.create({ data: { orderId, from, to, actor, note } });
}

/** Short memo-friendly code (PID-4821). Retries on collision, widening to 6 digits once the
 *  4-digit space gets crowded. Not a secret — order access uses accessToken. */
const newReference = (attempt: number) =>
  attempt < 2 ? `PID-${randomInt(1000, 10000)}` : `PID-${randomInt(100000, 1000000)}`;

export interface CreatedOrder { order: Order; quote: Quote }

export async function createOrder(input: CreateOrderInput, method: PaymentMethod, initialStatus: OrderStatus, ipHash: string): Promise<CreatedOrder> {
  const holdHours = method === "CASHAPP_MANUAL" ? brand.payments.cashApp.manualHoldHours : method === "COD" ? 1 : 2;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await serializable(async (tx) => {
        const lines = await priceLines(tx, input.items);
        const coupon = await loadCoupon(tx, input.couponCode);
        const q = computeQuote({ lines, fulfillment: input.fulfillment, zip: input.zip, state: input.address?.state, coupon });
        if (q.totalCents < 100) throw new HttpError(422, "total_too_low");
        for (const l of lines) await reserve(tx, l.variantId, l.quantity);
        if (coupon) await tx.coupon.update({ where: { id: coupon.id }, data: { redemptions: { increment: 1 } } });

        const order = await tx.order.create({
          data: {
            reference: newReference(attempt),
            accessToken: randomToken(32),
            status: "DRAFT",
            paymentMethod: method,
            fulfillment: input.fulfillment,
            email: input.contact.email,
            phone: input.contact.phone,
            name: input.contact.name,
            shipLine1: input.address?.line1,
            shipLine2: input.address?.line2,
            shipCity: input.address?.city,
            shipState: input.address?.state ?? "NC",
            shipZip: input.zip,
            subtotalCents: q.subtotalCents,
            discountCents: q.discountCents,
            shippingCents: q.shippingCents,
            taxCents: q.taxCents,
            totalCents: q.totalCents,
            taxRateBps: q.taxRateBps,
            couponId: coupon?.id,
            reservedUntil: new Date(Date.now() + holdHours * 3600_000),
            ipHash,
            items: { create: lines.map((l) => ({ variantId: l.variantId, sku: l.sku, name: l.name, unitPriceCents: l.unitPriceCents, quantity: l.quantity })) },
          },
        });
        await tx.orderEvent.create({ data: { orderId: order.id, to: "DRAFT", actor: "buyer" } });
        await transition(tx, order.id, "DRAFT", initialStatus, "system");
        return { order: { ...order, status: initialStatus }, quote: q };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002" && String(e.meta?.target).includes("reference")) continue;
      throw e;
    }
  }
  throw new HttpError(503, "busy", "Please try again.");
}

/** Cron: cancel unpaid orders whose hold expired and release their stock. */
export async function releaseExpiredHolds(): Promise<number> {
  const expired = await db.order.findMany({
    where: { reservedUntil: { lt: new Date() }, status: { in: ["AWAITING_PAYMENT", "AWAITING_MANUAL_PAYMENT", "COD_UNVERIFIED"] } },
    select: { id: true, status: true, reference: true },
    take: 200,
  });
  let n = 0;
  for (const o of expired) {
    try {
      await serializable((tx) => transition(tx, o.id, o.status, "CANCELLED", "system", "payment hold expired"));
      n++;
    } catch (e) {
      logger.warn("hold_release_skipped", { order: o.reference, err: e });
    }
  }
  return n;
}
