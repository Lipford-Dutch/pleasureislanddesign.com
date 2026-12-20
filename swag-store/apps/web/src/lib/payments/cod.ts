import "server-only";
import { hash, verify } from "@node-rs/argon2";
import type { Order } from "@prisma/client";
import { brand } from "@config/brand.config";
import { db, serializable } from "../db";
import { otpCode } from "../crypto";
import { HttpError } from "../http";
import { mail } from "../email";
import { isServiceZip } from "../pricing";
import { transition } from "../orders";
import type { InitiateResult, PaymentProvider } from "./types";

/**
 * Cash on Delivery / Local Pickup, geofenced to the coastal-NC ZIP allowlist.
 * Anti-abuse: ZIP fence, max order value, one open COD order cap per contact,
 * 6-digit email code (argon2id-hashed, 5 attempts, short TTL), plus route-level
 * rate limits and Turnstile.
 */
const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const; // OWASP minimum for argon2id

export const codProvider: PaymentProvider = {
  id: "cod",
  method: "COD",
  initialStatus: "COD_UNVERIFIED",
  eligible(ctx) {
    const cfg = brand.fulfillment.cod;
    if (!isServiceZip(ctx.zip)) return { ok: false, reason: "Cash on delivery is available only in our Wilmington & Coastal NC service area." };
    if (ctx.fulfillment === "SHIP") return { ok: false, reason: "Cash on delivery is for local pickup or local delivery only." };
    if (ctx.totalCents > cfg.maxOrderCents) return { ok: false, reason: `Cash orders are limited to $${cfg.maxOrderCents / 100}. Please choose PayPal, Venmo or Cash App.` };
    return { ok: true };
  },

  async initiate(order: Order): Promise<InitiateResult> {
    const open = await db.order.count({
      where: { email: order.email, paymentMethod: "COD", status: { in: ["COD_UNVERIFIED", "COD_CONFIRMED", "PACKING", "READY_FOR_PICKUP"] }, id: { not: order.id } },
    });
    if (open >= brand.fulfillment.cod.maxOpenOrdersPerContact) {
      throw new HttpError(429, "cod_limit", "You already have open cash orders with us. Please complete those first or choose another payment method.");
    }
    return issueCode(order);
  },
};

export async function issueCode(order: Order): Promise<InitiateResult> {
  const code = otpCode();
  const expiresAt = new Date(Date.now() + brand.fulfillment.cod.verificationTtlMinutes * 60_000);
  await db.codVerification.updateMany({ where: { orderId: order.id, verifiedAt: null }, data: { expiresAt: new Date() } }); // invalidate older codes
  await db.codVerification.create({ data: { orderId: order.id, channel: "email", codeHash: await hash(code, ARGON), expiresAt } });
  await mail.codCode(order, code);
  return { kind: "verification_required", channel: "email", expiresAt: expiresAt.toISOString() };
}

export async function verifyCode(order: Order, code: string): Promise<void> {
  const v = await db.codVerification.findFirst({ where: { orderId: order.id, verifiedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } });
  if (!v) throw new HttpError(410, "code_expired", "That code has expired. Request a new one.");
  if (v.attempts >= 5) throw new HttpError(429, "too_many_attempts", "Too many attempts. Request a new code.");
  await db.codVerification.update({ where: { id: v.id }, data: { attempts: { increment: 1 } } });
  if (!(await verify(v.codeHash, code))) throw new HttpError(422, "code_invalid", "That code doesn't match.");
  await serializable(async (tx) => {
    await tx.codVerification.update({ where: { id: v.id }, data: { verifiedAt: new Date() } });
    await transition(tx, order.id, "COD_UNVERIFIED", "COD_CONFIRMED", "buyer", "email code verified");
  });
}
