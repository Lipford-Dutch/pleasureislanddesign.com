import type { NextRequest } from "next/server";
import { z } from "zod";
import { withUtm } from "@config/brand.config";
import { HttpError, json, parseJson, route } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { brandQrPng, brandQrSvg } from "@/lib/qr";

export const runtime = "nodejs";

const ALLOWED_HOSTS = ["pleasureislanddesign.com", "www.pleasureislanddesign.com", "shop.pleasureislanddesign.com"];
const body = z.object({
  url: z.string().url().refine((u) => ALLOWED_HOSTS.includes(new URL(u).hostname) && new URL(u).protocol === "https:", "must be an https pleasureislanddesign.com URL"),
  /** Placement slug, e.g. "truck-decal", "jobsite-card", "flyer-dec26". */
  content: z.string().trim().min(2).max(40),
  background: z.enum(["cream", "white"]).default("white"),
  format: z.enum(["svg", "png"]).default("svg"),
});

/** Brand-compliant QR generator with UTM builder (#1E3A5F on white/cream, ECC M). */
export const POST = route(async (req: NextRequest) => {
  await requireAdmin({ minRole: "STAFF", mutating: true, csrfToken: req.headers.get("x-csrf-token") });
  const b = await parseJson(req, body);
  const target = withUtm(b.url, b.content);
  if (target.length > 300) throw new HttpError(422, "url_too_long");
  if (b.format === "png") {
    const png = await brandQrPng(target, b.background);
    return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Content-Disposition": `attachment; filename="pid-qr-${b.content}.png"`, "Cache-Control": "no-store" } });
  }
  return json({ target, svg: await brandQrSvg(target, b.background) });
});
