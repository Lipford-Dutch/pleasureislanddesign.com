import type { NextRequest } from "next/server";
import { z } from "zod";
import { db, serializable } from "@/lib/db";
import { clientIp, HttpError, json, parseJson, route } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { pseudonymize } from "@/lib/crypto";
import { transition } from "@/lib/orders";
import { mail } from "@/lib/email";

export const runtime = "nodejs";
const body = z.object({
  to: z.enum(["PACKING", "READY_FOR_PICKUP", "SHIPPED", "COMPLETED", "CANCELLED", "REFUNDED"]),
  trackingNumber: z.string().trim().regex(/^[A-Za-z0-9]{8,40}$/).optional(),
  note: z.string().trim().max(300).optional(),
});

/** Fulfillment moves. Refunds through PayPal are issued in the PayPal dashboard in Phase 1;
 *  the REFUNDED webhook then lands here automatically. This route records manual refunds (Cash App / COD). */
export const POST = route(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { to, trackingNumber, note } = await parseJson(req, body);
  const { user } = await requireAdmin({ minRole: to === "REFUNDED" ? "OWNER" : "STAFF", mutating: true, csrfToken: req.headers.get("x-csrf-token") });
  const id = z.string().min(20).max(40).parse((await ctx.params).id);
  const order = await db.order.findUnique({ where: { id } });
  if (!order) throw new HttpError(404, "not_found");
  if (to === "SHIPPED" && !trackingNumber) throw new HttpError(422, "tracking_required");
  if (to === "REFUNDED" && (order.paymentMethod === "PAYPAL" || order.paymentMethod === "VENMO")) {
    throw new HttpError(409, "refund_in_paypal", "Issue PayPal/Venmo refunds from the PayPal dashboard; the webhook updates this order.");
  }

  await serializable(async (tx) => {
    await transition(tx, order.id, order.status, to, `admin:${user.id}`, note);
    if (trackingNumber) await tx.order.update({ where: { id: order.id }, data: { trackingNumber } });
  });
  await audit(user.id, `order.status.${to.toLowerCase()}`, `order:${order.id}`, { from: order.status, to, trackingNumber: trackingNumber ?? null, note: note ?? null }, pseudonymize(clientIp(req)));
  if (to === "READY_FOR_PICKUP") await mail.readyForPickup(order);
  if (to === "SHIPPED" && trackingNumber) await mail.shipped(order, trackingNumber);
  return json({ ok: true });
});
