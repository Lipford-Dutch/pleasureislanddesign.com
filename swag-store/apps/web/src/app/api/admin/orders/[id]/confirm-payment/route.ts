import type { NextRequest } from "next/server";
import { z } from "zod";
import { db, serializable } from "@/lib/db";
import { clientIp, HttpError, json, parseJson, route } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { pseudonymize } from "@/lib/crypto";
import { settlePaid } from "@/lib/payments/settle";
import { transition } from "@/lib/orders";

export const runtime = "nodejs";
const body = z.object({
  /** Cash App transaction id / note the admin matched against the memo. */
  note: z.string().trim().max(200).optional(),
  /** Admin re-types the amount they actually received, in cents; must equal the order total. */
  receivedCents: z.number().int().positive(),
});

/**
 * One-click "Confirm Payment Received":
 *  - CASHAPP_MANUAL: AWAITING_MANUAL_PAYMENT -> PAID
 *  - COD:            READY_FOR_PICKUP -> COMPLETED (cash collected at handoff)
 */
export const POST = route(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { user } = await requireAdmin({ minRole: "STAFF", mutating: true, csrfToken: req.headers.get("x-csrf-token") });
  const id = z.string().min(20).max(40).parse((await ctx.params).id);
  const { note, receivedCents } = await parseJson(req, body);
  const order = await db.order.findUnique({ where: { id } });
  if (!order) throw new HttpError(404, "not_found");
  if (receivedCents !== order.totalCents) throw new HttpError(422, "amount_mismatch", `Received amount must equal the order total (${order.totalCents} cents).`);
  const ipHash = pseudonymize(clientIp(req));

  if (order.paymentMethod === "CASHAPP_MANUAL" && order.status === "AWAITING_MANUAL_PAYMENT") {
    await settlePaid(order, "manual", "CASHAPP_MANUAL", `manual-${order.id}`, receivedCents, `admin:${user.id}`, note);
  } else if (order.paymentMethod === "COD" && order.status === "READY_FOR_PICKUP") {
    await serializable(async (tx) => {
      await tx.paymentTransaction.create({ data: { orderId: order.id, provider: "manual", method: "COD", providerRef: `cod-${order.id}`, status: "MANUAL_CONFIRMED", amountCents: receivedCents, note } });
      await transition(tx, order.id, "READY_FOR_PICKUP", "COMPLETED", `admin:${user.id}`, note ?? "cash collected");
    });
  } else {
    throw new HttpError(409, "not_confirmable", "This order isn't waiting on a manual payment.");
  }
  await audit(user.id, "order.confirm_manual_payment", `order:${order.id}`, { reference: order.reference, receivedCents, note: note ?? null }, ipHash);
  return json({ ok: true });
});
