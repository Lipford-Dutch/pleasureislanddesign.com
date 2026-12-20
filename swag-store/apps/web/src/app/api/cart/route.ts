import type { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { json, parseJson, route } from "@/lib/http";
import { cartLine } from "@/lib/validation";

export const runtime = "nodejs";
const body = z.object({ items: z.array(cartLine).max(30) });

/** POST /api/cart — hydrate bag lines with server-side names, prices, images and availability. */
export const POST = route(async (req: NextRequest) => {
  const { items } = await parseJson(req, body);
  const vs = await db.variant.findMany({
    where: { id: { in: items.map((i) => i.variantId) }, active: true, product: { active: true } },
    include: { product: { select: { name: true, slug: true, images: { orderBy: { sortOrder: "asc" }, select: { basePath: true, color: true, kind: true } } } } },
  });
  return json({
    lines: items.flatMap((i) => {
      const v = vs.find((x) => x.id === i.variantId);
      if (!v) return [];
      const img = v.product.images.find((m) => m.color === v.color) ?? v.product.images[0];
      return [{
        variantId: v.id, quantity: i.quantity, name: v.product.name, slug: v.product.slug, color: v.color, size: v.size,
        unitPriceCents: v.priceCents, available: Math.max(0, v.stockOnHand - v.stockReserved), image: img?.basePath ?? null, imageKind: img?.kind ?? "photo",
      }];
    }),
  });
});
