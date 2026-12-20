import type { NextRequest } from "next/server";
import { json, route } from "@/lib/http";
import { paypalProvider } from "@/lib/payments/paypal";
import { processWebhook } from "@/lib/payments/settle";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * PayPal webhooks: PAYMENT.CAPTURE.COMPLETED | DENIED | REFUNDED.
 * Raw body is read ONCE and verified via PayPal's verify-webhook-signature API
 * (cert chain + CRC32 + webhook id), freshness <= 5 min, dedup by event id.
 * Returns 400 on bad signature (PayPal will NOT treat as delivered) and 200 on duplicates.
 */
export const POST = route(async (req: NextRequest) => {
  const raw = await req.text();
  if (raw.length > 256 * 1024) return json({ error: "too_large" }, 413);
  const ev = await paypalProvider.verifyWebhook!(raw, req.headers);
  if (!ev) {
    logger.warn("paypal_webhook_rejected");
    return json({ error: "invalid_signature" }, 400);
  }
  const result = await processWebhook("paypal", ev);
  logger.info("paypal_webhook", { type: ev.type, result });
  return json({ ok: true, result });
});
