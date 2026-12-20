import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { assertSameOrigin, HttpError, json, route } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { pseudonymize } from "@/lib/crypto";
import { orderTokenParam } from "@/lib/validation";
import { issueCode } from "@/lib/payments/cod";

export const runtime = "nodejs";

export const POST = route(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(req);
  const token = orderTokenParam.parse((await ctx.params).id);
  const order = await db.order.findUnique({ where: { accessToken: token } });
  if (!order || order.paymentMethod !== "COD" || order.status !== "COD_UNVERIFIED") throw new HttpError(404, "not_found");
  await rateLimit("codSend", pseudonymize(order.email));
  return json(await issueCode(order));
});
