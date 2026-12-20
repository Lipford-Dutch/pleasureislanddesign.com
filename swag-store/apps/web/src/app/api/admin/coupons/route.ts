import type { NextRequest } from "next/server";
import { z } from "zod";
import { brand } from "@config/brand.config";
import { db } from "@/lib/db";
import { clientIp, HttpError, json, parseJson, route } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { pseudonymize } from "@/lib/crypto";

export const runtime = "nodejs";

/** Brand Kit: every promotion MUST state an expiry date and terms; no banned words/claims. */
const body = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,24}$/),
  percentOff: z.number().int().min(1).max(50).optional(),
  amountOffCents: z.number().int().min(100).max(10_000).optional(),
  minSubtotalCents: z.number().int().min(0).default(0),
  maxRedemptions: z.number().int().min(1).max(10_000).optional(),
  expiresAt: z.coerce.date(),
  terms: z.string().trim().min(20).max(500),
}).superRefine((c, ctx) => {
  if (!!c.percentOff === !!c.amountOffCents) ctx.addIssue({ code: "custom", path: ["percentOff"], message: "set exactly one of percentOff or amountOffCents" });
  if (c.expiresAt <= new Date()) ctx.addIssue({ code: "custom", path: ["expiresAt"], message: "expiry must be in the future" });
  if (c.expiresAt.getTime() - Date.now() > 366 * 86400_000) ctx.addIssue({ code: "custom", path: ["expiresAt"], message: "max 12 months" });
  const t = c.terms.toLowerCase();
  for (const w of brand.guardrails.bannedWords) if (t.includes(w)) ctx.addIssue({ code: "custom", path: ["terms"], message: `off-brand word: "${w}"` });
  for (const re of brand.guardrails.bannedClaims) if (re.test(c.terms)) ctx.addIssue({ code: "custom", path: ["terms"], message: "unverified marketing claim" });
});

export const GET = route(async () => {
  await requireAdmin({ minRole: "STAFF" });
  return json(await db.coupon.findMany({ orderBy: { createdAt: "desc" }, take: 100 }));
});

export const POST = route(async (req: NextRequest) => {
  const { user } = await requireAdmin({ minRole: "OWNER", mutating: true, csrfToken: req.headers.get("x-csrf-token") });
  const c = await parseJson(req, body);
  if (await db.coupon.findUnique({ where: { code: c.code } })) throw new HttpError(409, "code_exists");
  const created = await db.coupon.create({ data: { ...c, percentOff: c.percentOff ?? null, amountOffCents: c.amountOffCents ?? null } });
  await audit(user.id, "coupon.create", `coupon:${created.id}`, { code: c.code, expiresAt: c.expiresAt.toISOString() }, pseudonymize(clientIp(req)));
  return json(created, 201);
});
