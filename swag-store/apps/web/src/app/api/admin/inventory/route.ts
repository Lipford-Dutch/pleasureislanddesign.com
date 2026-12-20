import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { clientIp, HttpError, json, parseJson, route } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { pseudonymize } from "@/lib/crypto";

export const runtime = "nodejs";

const body = z.object({
  variantId: z.string().min(20).max(40),
  /** Relative adjustment (received stock, damaged, resellable return). Never an absolute overwrite. */
  delta: z.number().int().min(-500).max(500).optional(),
  priceCents: z.number().int().min(100).max(100_000).optional(),
  active: z.boolean().optional(),
  reason: z.string().trim().min(3).max(200),
});

export const POST = route(async (req: NextRequest) => {
  const { user } = await requireAdmin({ minRole: "STAFF", mutating: true, csrfToken: req.headers.get("x-csrf-token") });
  const { variantId, delta, priceCents, active, reason } = await parseJson(req, body);
  const before = await db.variant.findUnique({ where: { id: variantId } });
  if (!before) throw new HttpError(404, "not_found");
  if (priceCents != null && user.role !== "OWNER") throw new HttpError(403, "owner_only_pricing");
  if (delta != null) {
    // Atomic and never below what's already reserved by open orders.
    const n = await db.$executeRaw`UPDATE "Variant" SET "stockOnHand" = "stockOnHand" + ${delta}
      WHERE id = ${variantId} AND "stockOnHand" + ${delta} >= "stockReserved"`;
    if (n !== 1) throw new HttpError(409, "below_reserved", "That would drop stock below units held for open orders.");
  }
  const after = await db.variant.update({ where: { id: variantId }, data: { ...(priceCents != null ? { priceCents } : {}), ...(active != null ? { active } : {}) } });
  await audit(user.id, "inventory.adjust", `variant:${variantId}`, {
    sku: before.sku, reason, delta: delta ?? 0,
    price: priceCents != null ? { from: before.priceCents, to: priceCents } : null,
    active: active != null ? { from: before.active, to: active } : null,
    stockAfter: after.stockOnHand,
  }, pseudonymize(clientIp(req)));
  return json({ ok: true, stockOnHand: after.stockOnHand, stockReserved: after.stockReserved });
});
