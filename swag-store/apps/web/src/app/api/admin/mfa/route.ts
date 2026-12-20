import type { NextRequest } from "next/server";
import { z } from "zod";
import { authenticator } from "otplib";
import { assertSameOrigin, clientIp, HttpError, json, parseJson, route } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { pseudonymize } from "@/lib/crypto";
import { completeMfa, newTotpSecret, pendingMfaSession, storeTotp, totpUri } from "@/lib/auth";
import { brandQrSvg } from "@/lib/qr";
import { audit } from "@/lib/audit";

export const runtime = "nodejs";

/** GET: first-time enrollment — returns a TOTP QR for the pending user (only if not yet enrolled). */
export const GET = route(async () => {
  const s = await pendingMfaSession();
  if (!s) throw new HttpError(401, "unauthenticated");
  if (s.user.totpEnabled) return json({ enrolled: true });
  const secret = newTotpSecret();
  // Secret is held client-side only until confirmed with a valid code in POST.
  return json({ enrolled: false, secret, qrSvg: await brandQrSvg(totpUri(s.user.email, secret), "white") });
});

const body = z.object({ code: z.string().regex(/^\d{6}$/), enrollSecret: z.string().regex(/^[A-Z2-7]{32}$/).optional() });

/** POST: verify code (and finish enrollment if enrollSecret given). Rotates the session on success. */
export const POST = route(async (req: NextRequest) => {
  assertSameOrigin(req);
  await rateLimit("login", pseudonymize(clientIp(req)));
  const { code, enrollSecret } = await parseJson(req, body);
  const s = await pendingMfaSession();
  if (!s) throw new HttpError(401, "unauthenticated");
  if (!s.user.totpEnabled) {
    if (!enrollSecret || !authenticator.check(code, enrollSecret)) throw new HttpError(401, "invalid_code", "That code didn't work.");
    await storeTotp(s.user.id, enrollSecret);
    await audit(s.user.id, "admin.mfa_enrolled", `admin:${s.user.id}`);
  }
  const user = await completeMfa(code);
  await audit(user.id, "admin.login", `admin:${user.id}`, undefined, pseudonymize(clientIp(req)));
  return json({ ok: true });
});
