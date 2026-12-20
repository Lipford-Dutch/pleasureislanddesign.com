import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertSameOrigin, clientIp, HttpError, parseJson, route } from "@/lib/http";
import { withIdempotency } from "@/lib/idempotency";
import { rateLimit } from "@/lib/rate-limit";
import { pseudonymize } from "@/lib/crypto";
import { orderTokenParam } from "@/lib/validation";
import { providerFor } from "@/lib/payments/registry";
import { settleFailed, settlePaid } from "@/lib/payments/settle";

export const runtime = "nodejs";
const body = z.object({ paypalOrderId: z.string().regex(/^[A-Z0-9]{10,24}$/) });

/**
 * POST /api/orders/:orderToken/capture — called from the SDK's onApprove.
 * :id is the unguessable order access token (not the DB id), so orders can't be enumerated.
 */
export const POST = route(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(req);
  await rateLimit("capture", pseudonymize(clientIp(req)));
  const token = orderTokenParam.parse((await ctx.params).id);
  const { paypalOrderId } = await parseJson(req, body);

  return withIdempotency(req.headers.get("idempotency-key"), "order.capture", { token, paypalOrderId }, async () => {
    const order = await db.order.findUnique({ where: { accessToken: token } });
    if (!order) throw new HttpError(404, "not_found");
    if (order.paymentMethod !== "PAYPAL" && order.paymentMethod !== "VENMO") throw new HttpError(409, "wrong_method");
    // The PayPal order id must be the one WE created for THIS order.
    const owned = await db.paymentTransaction.findFirst({ where: { orderId: order.id, provider: "paypal", providerRef: paypalOrderId, status: "CREATED" } });
    if (!owned) throw new HttpError(409, "paypal_order_mismatch");
    if (order.status === "PAID") return { status: 200, body: { status: "PAID", reference: order.reference } };
    if (order.status !== "AWAITING_PAYMENT") throw new HttpError(409, "order_not_payable", "This order can no longer be paid. Please start a new checkout.");

    const result = await providerFor(order.paymentMethod).capture!(order, paypalOrderId);
    if (!result.ok) {
      if (result.reason === "instrument_declined") {
        // Buyer can pick another funding source in the same PayPal session.
        return { status: 402, body: { error: "instrument_declined", retry: true } };
      }
      await settleFailed(order, "paypal", paypalOrderId, "buyer");
      return { status: 402, body: { error: "payment_failed", reason: result.reason } };
    }
    if (result.pending) return { status: 202, body: { status: "AWAITING_PAYMENT", pending: true, reference: order.reference } };
    await settlePaid(order, "paypal", order.paymentMethod, result.providerRef, result.amountCents, "buyer");
    return { status: 200, body: { status: "PAID", reference: order.reference } };
  });
});
