import type { NextRequest } from "next/server";
import { brand } from "@config/brand.config";
import { assertSameOrigin, clientIp, HttpError, parseJson, route } from "@/lib/http";
import { createOrderSchema } from "@/lib/validation";
import { withIdempotency } from "@/lib/idempotency";
import { rateLimit } from "@/lib/rate-limit";
import { pseudonymize } from "@/lib/crypto";
import { verifyTurnstile } from "@/lib/turnstile";
import { createOrder, quote, transition } from "@/lib/orders";
import { resolveProvider } from "@/lib/payments/registry";
import { mail } from "@/lib/email";
import { serializable } from "@/lib/db";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";

/**
 * POST /api/orders   (Idempotency-Key header required)
 * Body: cart lines (variantId + quantity ONLY), fulfillment, ZIP, contact, payment choice.
 * Server: prices, taxes, ships, reserves stock atomically, then hands off to the provider.
 */
export const POST = route(async (req: NextRequest) => {
  assertSameOrigin(req);
  const ip = clientIp(req);
  const ipHash = pseudonymize(ip);
  await rateLimit("checkout", ipHash);
  const input = await parseJson(req, createOrderSchema);

  return withIdempotency(req.headers.get("idempotency-key"), "order.create", input, async () => {
    const provider = resolveProvider(input.paymentMethod);
    const local = input.fulfillment !== "SHIP";
    if (local && !brand.fulfillment.serviceZips.includes(input.zip)) {
      throw new HttpError(422, "outside_service_area", "Local pickup and delivery are available in Wilmington & Coastal NC ZIP codes only.");
    }
    if (input.paymentMethod === "COD") await rateLimit("codSend", pseudonymize(input.contact.email));
    // Bot friction on every guest checkout; COD especially.
    await verifyTurnstile(input.turnstileToken, ip);

    const q = await quote(input);
    const elig = provider.eligible({ zip: input.zip, fulfillment: input.fulfillment, totalCents: q.totalCents, email: input.contact.email });
    if (!elig.ok) throw new HttpError(422, "method_not_eligible", elig.reason);

    const { order } = await createOrder(input, provider.method, provider.initialStatus, ipHash);
    let payment;
    try {
      payment = await provider.initiate(order);
    } catch (e) {
      // Provider unreachable: cancel immediately so stock is not stranded.
      logger.error("payment_initiate_failed", { order: order.reference, provider: provider.id, err: e });
      await serializable((tx) => transition(tx, order.id, order.status, "CANCELLED", "system", "provider initiate failed")).catch(() => {});
      if (e instanceof HttpError) throw e;
      throw new HttpError(502, "payment_provider_unavailable", "Payment provider is unavailable. Please try another method.");
    }
    if (payment.kind === "manual_instructions") {
      await mail.cashAppInstructions(order, payment.cashtag, order.reservedUntil ?? new Date());
      await mail.adminNewOrder(order);
    }
    logger.info("order_created", { order: order.reference, method: provider.method, total: order.totalCents });
    return {
      status: 201,
      body: {
        orderToken: order.accessToken,
        reference: order.reference,
        status: order.status,
        totals: { subtotalCents: order.subtotalCents, discountCents: order.discountCents, shippingCents: order.shippingCents, taxCents: order.taxCents, totalCents: order.totalCents },
        payment,
      },
    };
  });
});
