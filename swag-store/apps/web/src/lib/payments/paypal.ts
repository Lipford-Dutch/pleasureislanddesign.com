import "server-only";
import type { Order } from "@prisma/client";
import { brand } from "@config/brand.config";
import { db } from "../db";
import { env } from "../env";
import { HttpError } from "../http";
import { logger } from "../logger";
import { centsToDecimal } from "../pricing";
import type { CaptureResult, InitiateResult, PaymentProvider, VerifiedWebhook } from "./types";

/**
 * PayPal + Venmo via PayPal Orders v2 (server) and JS SDK v6 (client, components
 * ["paypal-payments","venmo-payments"]). Both buttons create the SAME server-side
 * order type; only payment_source differs. Card data never touches our servers.
 */
const API = () => (env().PAYPAL_ENV === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com");

/** Throws rather than calling PayPal with blank credentials when PAYPAL_MODE=off. */
function credential(k: "PAYPAL_CLIENT_ID" | "PAYPAL_CLIENT_SECRET" | "PAYPAL_WEBHOOK_ID"): string {
  const v = env()[k];
  if (!v) throw new HttpError(422, "method_disabled", `${k} is unset (PAYPAL_MODE=off)`);
  return v;
}

let tokenCache: { token: string; exp: number } | null = null;
async function accessToken(): Promise<string> {
  if (tokenCache && tokenCache.exp > Date.now() + 60_000) return tokenCache.token;
  const basic = Buffer.from(`${credential("PAYPAL_CLIENT_ID")}:${credential("PAYPAL_CLIENT_SECRET")}`).toString("base64");
  const res = await fetch(`${API()}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`paypal_oauth_${res.status}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  tokenCache = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return j.access_token;
}

async function pp<T>(path: string, init: { method: string; body?: unknown; requestId?: string }): Promise<{ status: number; data: T }> {
  const res = await fetch(`${API()}${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init.requestId ? { "PayPal-Request-Id": init.requestId } : {}), // PayPal-side idempotency
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, data };
}

function orderBody(order: Order & { items: { name: string; sku: string; unitPriceCents: number; quantity: number }[] }, method: "PAYPAL" | "VENMO") {
  const usd = (c: number) => ({ currency_code: "USD", value: centsToDecimal(c) });
  const ship = order.fulfillment !== "LOCAL_PICKUP";
  const experience = { brand_name: brand.payments.paypal.brandName, shipping_preference: ship ? "SET_PROVIDED_ADDRESS" : "NO_SHIPPING", user_action: "PAY_NOW" };
  return {
    intent: "CAPTURE",
    payment_source: method === "VENMO" ? { venmo: { experience_context: experience } } : { paypal: { experience_context: experience } },
    purchase_units: [{
      reference_id: order.id,
      custom_id: order.reference,
      invoice_id: order.reference,
      description: `${brand.store.legalName} — order ${order.reference}`,
      soft_descriptor: "PLEASUREISLAND",
      amount: {
        ...usd(order.totalCents),
        breakdown: {
          item_total: usd(order.subtotalCents),
          shipping: usd(order.shippingCents),
          tax_total: usd(order.taxCents),
          discount: usd(order.discountCents),
        },
      },
      items: order.items.map((i) => ({ name: i.name.slice(0, 127), sku: i.sku, quantity: String(i.quantity), unit_amount: usd(i.unitPriceCents), category: "PHYSICAL_GOODS" })),
      ...(ship && order.shipLine1 ? {
        shipping: {
          name: { full_name: order.name },
          address: { address_line_1: order.shipLine1, address_line_2: order.shipLine2 ?? undefined, admin_area_2: order.shipCity, admin_area_1: order.shipState, postal_code: order.shipZip, country_code: "US" },
        },
      } : {}),
    }],
  };
}

const toCents = (v: string) => Math.round(Number(v) * 100);

function makeProvider(method: "PAYPAL" | "VENMO"): PaymentProvider {
  return {
    id: method === "PAYPAL" ? "paypal" : "venmo",
    method,
    initialStatus: "AWAITING_PAYMENT",
    eligible: () => ({ ok: true }), // buyer-side eligibility comes from SDK findEligibleMethods()

    async initiate(order): Promise<InitiateResult> {
      const full = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: true } });
      const { status, data } = await pp<{ id: string; status: string }>("/v2/checkout/orders", {
        method: "POST", body: orderBody(full, method), requestId: `create-${order.id}`,
      });
      if (status >= 300 || !data.id) throw new Error(`paypal_create_${status}`);
      await db.paymentTransaction.create({
        data: { orderId: order.id, provider: "paypal", method, providerRef: data.id, status: "CREATED", amountCents: order.totalCents },
      });
      return { kind: "paypal_order", paypalOrderId: data.id };
    },

    async capture(order, paypalOrderId): Promise<CaptureResult> {
      type Cap = { id: string; status: string; amount: { value: string; currency_code: string }; custom_id?: string };
      const { status, data } = await pp<{ status: string; purchase_units?: { payments?: { captures?: Cap[] } }[]; details?: { issue: string }[] }>(
        `/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`, { method: "POST", requestId: `capture-${order.id}` },
      );
      if (status === 422 && data.details?.[0]?.issue === "INSTRUMENT_DECLINED") return { ok: false, reason: "instrument_declined" };
      if (status >= 300) return { ok: false, reason: `paypal_capture_${status}` };
      const cap = data.purchase_units?.[0]?.payments?.captures?.[0];
      if (!cap) return { ok: false, reason: "no_capture" };
      if (cap.custom_id && cap.custom_id !== order.reference) return { ok: false, reason: "reference_mismatch" };
      if (cap.status === "PENDING") return { ok: true, pending: true, providerRef: cap.id };
      if (cap.status !== "COMPLETED") return { ok: false, reason: `capture_${cap.status.toLowerCase()}` };
      // Amount integrity: what PayPal captured MUST equal what our DB computed.
      if (cap.amount.currency_code !== "USD" || toCents(cap.amount.value) !== order.totalCents) {
        logger.error("paypal_amount_mismatch", { order: order.reference, captured: cap.amount, expected: order.totalCents });
        return { ok: false, reason: "amount_mismatch" };
      }
      return { ok: true, providerRef: cap.id, amountCents: order.totalCents };
    },

    async verifyWebhook(rawBody, headers): Promise<VerifiedWebhook | null> {
      const h = (k: string) => headers.get(k) ?? "";
      const tTime = Date.parse(h("paypal-transmission-time"));
      if (!Number.isFinite(tTime) || Math.abs(Date.now() - tTime) > 5 * 60_000) return null; // stale / replayed
      let event: { id: string; event_type: string; resource: Record<string, any> };
      try { event = JSON.parse(rawBody); } catch { return null; }
      // Only accept cert URLs hosted by PayPal (PayPal also validates server-side).
      const certUrl = h("paypal-cert-url");
      if (!/^https:\/\/api(-m)?\.(sandbox\.)?paypal\.com\//.test(certUrl)) return null;
      const { status, data } = await pp<{ verification_status: string }>("/v1/notifications/verify-webhook-signature", {
        method: "POST",
        body: {
          auth_algo: h("paypal-auth-algo"), cert_url: certUrl, transmission_id: h("paypal-transmission-id"),
          transmission_sig: h("paypal-transmission-sig"), transmission_time: h("paypal-transmission-time"),
          webhook_id: credential("PAYPAL_WEBHOOK_ID"), webhook_event: event,
        },
      });
      if (status !== 200 || data.verification_status !== "SUCCESS") return null;

      const r = event.resource ?? {};
      const ppOrderId: string | undefined = r.supplementary_data?.related_ids?.order_id;
      // Captures carry custom_id + invoice_id; refund resources carry invoice_id. Both = our reference.
      const ref = r.custom_id ?? r.invoice_id;
      const lookup = ref ? { by: "reference" as const, value: String(ref) } : { by: "providerRef" as const, value: String(ppOrderId ?? "") };
      const amt = r.amount ? toCents(r.amount.value) : 0;
      switch (event.event_type) {
        case "PAYMENT.CAPTURE.COMPLETED":
          return { eventId: event.id, type: event.event_type, action: { kind: "paid", orderLookup: lookup, providerRef: r.id, amountCents: amt, currency: r.amount?.currency_code } };
        case "PAYMENT.CAPTURE.DENIED":
        case "PAYMENT.CAPTURE.DECLINED":
          return { eventId: event.id, type: event.event_type, action: { kind: "failed", orderLookup: lookup, providerRef: r.id } };
        case "PAYMENT.CAPTURE.REFUNDED":
          return { eventId: event.id, type: event.event_type, action: { kind: "refunded", orderLookup: lookup, providerRef: r.id, amountCents: amt } };
        default:
          return { eventId: event.id, type: event.event_type, action: { kind: "ignore" } };
      }
    },
  };
}

export const paypalProvider = makeProvider("PAYPAL");
export const venmoProvider = makeProvider("VENMO");
/** Browser-safe client id for SDK v6 createInstance({ clientId }). */
export const paypalClientId = () => env().PAYPAL_CLIENT_ID ?? null;
export const paypalSdkUrl = () => (env().PAYPAL_ENV === "live" ? "https://www.paypal.com/web-sdk/v6/core" : "https://www.sandbox.paypal.com/web-sdk/v6/core");
