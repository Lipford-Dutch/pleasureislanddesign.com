import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { clientIp, HttpError, json, parseJson, route } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { pseudonymize } from "@/lib/crypto";

export const runtime = "nodejs";

const body = z.object({ productId: z.string().min(20).max(40), active: z.boolean() });

/** POST /api/admin/products: publish or hide a product. Owner only, audit-logged. */
export const POST = route(async (req: NextRequest) => {
  const { user } = await requireAdmin({ minRole: "OWNER", mutating: true, csrfToken: req.headers.get("x-csrf-token") });
  const { productId, active } = await parseJson(req, body);
  const before = await db.product.findUnique({ where: { id: productId }, select: { slug: true, active: true } });
  if (!before) throw new HttpError(404, "not_found");
  await db.product.update({ where: { id: productId }, data: { active } });
  await audit(user.id, active ? "product.publish" : "product.hide", `product:${productId}`, { slug: before.slug, from: before.active, to: active }, pseudonymize(clientIp(req)));
  return json({ ok: true, active });
});
