import type { NextRequest } from "next/server";
import { z } from "zod";
import { assertSameOrigin, clientIp, json, parseJson, route } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { pseudonymize } from "@/lib/crypto";
import { checkPassword, createSession } from "@/lib/auth";
import { verifyTurnstile } from "@/lib/turnstile";

export const runtime = "nodejs";
const body = z.object({ email: z.string().email().max(120), password: z.string().min(1).max(200), turnstileToken: z.string().max(2048).optional() });

/** Step 1 of 2: password. Creates an MFA-pending session that can't reach any admin route. */
export const POST = route(async (req: NextRequest) => {
  assertSameOrigin(req);
  const ip = clientIp(req);
  const { email, password, turnstileToken } = await parseJson(req, body);
  await rateLimit("login", pseudonymize(ip));
  await rateLimit("login", pseudonymize(email));
  await verifyTurnstile(turnstileToken, ip);
  const user = await checkPassword(email, password);
  await createSession(user.id, false);
  return json({ next: user.totpEnabled ? "mfa" : "mfa_enroll" });
});
