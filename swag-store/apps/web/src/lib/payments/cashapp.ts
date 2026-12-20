import "server-only";
import type { Order } from "@prisma/client";
import { brand } from "@config/brand.config";
import { db } from "../db";
import { env } from "../env";
import { hmacSha256, safeEqual } from "../crypto";
import { centsToDecimal } from "../pricing";
import type { InitiateResult, PaymentProvider, VerifiedWebhook } from "./types";

/* ------------------------------------------------------------------------------------------
 * Mode A — Automated Cash App Pay through a Square-hosted payment link.
 * Buyer is redirected to Square (QR on desktop, app-switch on mobile); confirmation arrives
 * via the payment.updated webhook. Nothing card- or wallet-related touches our origin.
 * ---------------------------------------------------------------------------------------- */
const SQ = () => (env().SQUARE_ENV === "production" ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com");

async function square<T>(path: string, body: unknown): Promise<{ status: number; data: T }> {
  const res = await fetch(`${SQ()}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env().SQUARE_ACCESS_TOKEN}`,
      "Square-Version": env().SQUARE_API_VERSION!,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  return { status: res.status, data: (await res.json().catch(() => ({}))) as T };
}

export const cashAppAutomatedProvider: PaymentProvider = {
  id: "cashapp_automated",
  method: "CASHAPP_AUTOMATED",
  initialStatus: "AWAITING_PAYMENT",
  eligible: () => (env().CASHAPP_MODE === "automated" ? { ok: true } : { ok: false, reason: "cashapp_automated_disabled" }),

  async initiate(order): Promise<InitiateResult> {
    const { status, data } = await square<{ payment_link?: { url: string; order_id: string }; errors?: unknown[] }>(
      "/v2/online-checkout/payment-links",
      {
        idempotency_key: `pl-${order.id}`,
        quick_pay: {
          name: `${brand.store.legalName} — order ${order.reference}`,
          price_money: { amount: order.totalCents, currency: "USD" }, // already includes tax + shipping (server-computed)
          location_id: env().SQUARE_LOCATION_ID,
        },
        checkout_options: {
          accepted_payment_methods: { cash_app_pay: true, apple_pay: false, google_pay: false, afterpay_clearpay: false },
          redirect_url: `${env().APP_URL}/orders/${order.accessToken}`,
          ask_for_shipping_address: false,
        },
        payment_note: order.reference,
      },
    );
    if (status >= 300 || !data.payment_link) throw new Error(`square_link_${status}`);
    await db.paymentTransaction.create({
      data: { orderId: order.id, provider: "square", method: "CASHAPP_AUTOMATED", providerRef: data.payment_link.order_id, status: "CREATED", amountCents: order.totalCents },
    });
    return { kind: "redirect", url: data.payment_link.url };
  },

  async verifyWebhook(rawBody, headers): Promise<VerifiedWebhook | null> {
    const sig = headers.get("x-square-hmacsha256-signature") ?? "";
    // Square signs notificationUrl + rawBody with HMAC-SHA256 (base64).
    const expected = hmacSha256(env().SQUARE_WEBHOOK_SIGNATURE_KEY!, env().SQUARE_WEBHOOK_URL! + rawBody, "base64");
    if (!sig || !safeEqual(sig, expected)) return null;
    let ev: { event_id: string; type: string; created_at: string; data?: { object?: { payment?: any } } };
    try { ev = JSON.parse(rawBody); } catch { return null; }
    if (Math.abs(Date.now() - Date.parse(ev.created_at)) > 10 * 60_000) return null; // stale replay
    const p = ev.data?.object?.payment;
    if (ev.type !== "payment.updated" && ev.type !== "payment.created") return { eventId: ev.event_id, type: ev.type, action: { kind: "ignore" } };
    if (!p?.order_id) return { eventId: ev.event_id, type: ev.type, action: { kind: "ignore" } };
    const lookup = { by: "providerRef" as const, value: String(p.order_id) };
    if (p.status === "COMPLETED") {
      return { eventId: ev.event_id, type: ev.type, action: { kind: "paid", orderLookup: lookup, providerRef: p.id, amountCents: Number(p.amount_money?.amount), currency: p.amount_money?.currency } };
    }
    if (p.status === "FAILED" || p.status === "CANCELED") {
      return { eventId: ev.event_id, type: ev.type, action: { kind: "failed", orderLookup: lookup, providerRef: p.id } };
    }
    return { eventId: ev.event_id, type: ev.type, action: { kind: "ignore" } };
  },
};

/* ------------------------------------------------------------------------------------------
 * Mode B — Manual zero-fee P2P to the shop's $Cashtag.
 * Order sits in AWAITING_MANUAL_PAYMENT with stock held for manualHoldHours; an admin
 * clicks "Confirm Payment Received" after matching the memo (PID-xxxx) and amount.
 * ---------------------------------------------------------------------------------------- */
export const cashAppManualProvider: PaymentProvider = {
  id: "cashapp_manual",
  method: "CASHAPP_MANUAL",
  initialStatus: "AWAITING_MANUAL_PAYMENT",
  eligible: () => (env().CASHAPP_MODE === "manual" ? { ok: true } : { ok: false, reason: "cashapp_manual_disabled" }),
  async initiate(order: Order): Promise<InitiateResult> {
    const tag = brand.payments.cashApp.cashtag.replace(/^\$/, "");
    return {
      kind: "manual_instructions",
      cashtag: `$${tag}`,
      reference: order.reference,
      amountCents: order.totalCents,
      // cash.app/$tag/12.34 pre-fills the amount; the buyer adds the reference in "For".
      payUrl: `https://cash.app/$${encodeURIComponent(tag)}/${centsToDecimal(order.totalCents)}`,
      expiresAt: (order.reservedUntil ?? new Date()).toISOString(),
    };
  },
};
