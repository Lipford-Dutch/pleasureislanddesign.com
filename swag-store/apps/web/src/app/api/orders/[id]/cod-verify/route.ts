import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { assertSameOrigin, clientIp, HttpError, json, parseJson, route } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { pseudonymize } from "@/lib/crypto";
import { codVerifySchema, orderTokenParam } from "@/lib/validation";
import { verifyCode } from "@/lib/payments/cod";
import { mail } from "@/lib/email";

export const runtime = "nodejs";

/** POST /api/orders/:orderToken/cod-verify { code } — COD_UNVERIFIED -> COD_CONFIRMED */
export const POST = route(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(req);
  const token = orderTokenParam.parse((await ctx.params).id);
  await rateLimit("codVerify", pseudonymize(clientIp(req)));
  const { code } = await parseJson(req, codVerifySchema);
  const order = await db.order.findUnique({ where: { accessToken: token } });
  if (!order || order.paymentMethod !== "COD") throw new HttpError(404, "not_found");
  await rateLimit("codVerify", pseudonymize(order.email));
  if (order.status !== "COD_UNVERIFIED") return json({ status: order.status });
  await verifyCode(order, code);
  await mail.adminNewOrder(order);
  return json({ status: "COD_CONFIRMED", reference: order.reference });
});
