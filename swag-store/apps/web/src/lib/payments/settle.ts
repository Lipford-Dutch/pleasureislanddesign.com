import "server-only";
import type { Order, PaymentMethod } from "@prisma/client";
import { db, serializable } from "../db";
import { logger } from "../logger";
import { mail } from "../email";
import { transition } from "../orders";
import type { OrderLookup, VerifiedWebhook } from "./types";

async function findOrder(l: OrderLookup): Promise<Order | null> {
  if (l.by === "id") return db.order.findUnique({ where: { id: l.value } });
  if (l.by === "reference") return db.order.findUnique({ where: { reference: l.value } });
  const t = await db.paymentTransaction.findFirst({ where: { providerRef: l.value }, include: { order: true } });
  return t?.order ?? null;
}

/** Idempotent: a second call (capture route + webhook racing) is a no-op. */
export async function settlePaid(order: Order, provider: string, method: PaymentMethod, providerRef: string, amountCents: number, actor: string, note?: string) {
  if (amountCents !== order.totalCents) {
    logger.error("settle_amount_mismatch", { order: order.reference, amountCents, expected: order.totalCents });
    throw new Error("amount_mismatch");
  }
  const changed = await serializable(async (tx) => {
    const cur = await tx.order.findUniqueOrThrow({ where: { id: order.id } });
    if (cur.status !== "AWAITING_PAYMENT" && cur.status !== "AWAITING_MANUAL_PAYMENT") {
      // Paid after the hold expired and we cancelled: record money, flag for admin refund/restock.
      if (cur.status === "CANCELLED") {
        await tx.orderEvent.create({ data: { orderId: cur.id, from: cur.status, to: cur.status, actor, note: `PAYMENT RECEIVED AFTER CANCEL (${providerRef}) — refund or reinstate` } });
      }
      return false;
    }
    await tx.paymentTransaction.upsert({
      where: { provider_providerRef_status: { provider, providerRef, status: method === "CASHAPP_MANUAL" ? "MANUAL_CONFIRMED" : "CAPTURED" } },
      update: {},
      create: { orderId: cur.id, provider, method, providerRef, status: method === "CASHAPP_MANUAL" ? "MANUAL_CONFIRMED" : "CAPTURED", amountCents, note },
    });
    await transition(tx, cur.id, cur.status, "PAID", actor, note);
    return true;
  });
  if (changed) {
    await mail.orderConfirmed(order);
    await mail.adminNewOrder(order);
  }
  return changed;
}

export async function settleFailed(order: Order, provider: string, providerRef: string, actor: string) {
  await serializable(async (tx) => {
    const cur = await tx.order.findUniqueOrThrow({ where: { id: order.id } });
    // ON CONFLICT DO NOTHING — a caught error inside a Postgres transaction would abort the whole tx.
    await tx.paymentTransaction.createMany({ data: [{ orderId: cur.id, provider, method: cur.paymentMethod, providerRef, status: "DENIED", amountCents: cur.totalCents }], skipDuplicates: true });
    if (cur.status === "AWAITING_PAYMENT") await transition(tx, cur.id, cur.status, "CANCELLED", actor, "payment denied");
    else if (cur.status === "PAID") await tx.orderEvent.create({ data: { orderId: cur.id, from: cur.status, to: cur.status, actor, note: "CAPTURE REVERSED/DENIED after PAID — hold fulfillment" } });
  });
}

/** Process one verified webhook exactly once (WebhookEvent PK = provider event id). */
export async function processWebhook(provider: string, ev: VerifiedWebhook): Promise<"processed" | "duplicate" | "ignored" | "unknown_order"> {
  const id = `${provider}:${ev.eventId}`;
  const { count } = await db.webhookEvent.createMany({ data: [{ id, provider, type: ev.type }], skipDuplicates: true });
  if (count === 0) {
    const prior = await db.webhookEvent.findUnique({ where: { id } });
    if (prior?.processedAt) return "duplicate"; // else: earlier attempt crashed mid-way; reprocess (settle* are idempotent)
  }
  const a = ev.action;
  if (a.kind === "ignore") { await markDone(provider, ev); return "ignored"; }
  const order = await findOrder(a.orderLookup);
  if (!order) { logger.warn("webhook_unknown_order", { provider, type: ev.type }); await markDone(provider, ev); return "unknown_order"; }
  const actor = `webhook:${provider}`;
  if (a.kind === "paid") {
    if (a.currency && a.currency !== "USD") throw new Error("currency_mismatch");
    await settlePaid(order, provider, order.paymentMethod, a.providerRef, a.amountCents, actor);
  } else if (a.kind === "failed") {
    await settleFailed(order, provider, a.providerRef, actor);
  } else if (a.kind === "refunded") {
    await serializable(async (tx) => {
      const cur = await tx.order.findUniqueOrThrow({ where: { id: order.id } });
      await tx.paymentTransaction.upsert({
        where: { provider_providerRef_status: { provider, providerRef: a.providerRef, status: "REFUNDED" } },
        update: {}, create: { orderId: cur.id, provider, method: cur.paymentMethod, providerRef: a.providerRef, status: "REFUNDED", amountCents: a.amountCents },
      });
      // Full refund moves the order; partial refunds are recorded only.
      if (a.amountCents >= cur.totalCents && cur.status !== "REFUNDED" && cur.status !== "CANCELLED") {
        await transition(tx, cur.id, cur.status, "REFUNDED", actor);
      }
    });
  }
  await markDone(provider, ev);
  return "processed";
}

const markDone = (provider: string, ev: VerifiedWebhook) =>
  db.webhookEvent.update({ where: { id: `${provider}:${ev.eventId}` }, data: { processedAt: new Date() } });
