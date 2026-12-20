import type { NextRequest } from "next/server";
import { env } from "@/lib/env";
import { json, route } from "@/lib/http";
import { cashAppAutomatedProvider } from "@/lib/payments/cashapp";
import { processWebhook } from "@/lib/payments/settle";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Square webhooks (Cash App Pay): x-square-hmacsha256-signature over notificationUrl + raw body. */
export const POST = route(async (req: NextRequest) => {
  if (env().CASHAPP_MODE !== "automated") return json({ error: "disabled" }, 404);
  const raw = await req.text();
  if (raw.length > 256 * 1024) return json({ error: "too_large" }, 413);
  const ev = await cashAppAutomatedProvider.verifyWebhook!(raw, req.headers);
  if (!ev) {
    logger.warn("square_webhook_rejected");
    return json({ error: "invalid_signature" }, 401);
  }
  const result = await processWebhook("square", ev);
  logger.info("square_webhook", { type: ev.type, result });
  return json({ ok: true, result });
});
