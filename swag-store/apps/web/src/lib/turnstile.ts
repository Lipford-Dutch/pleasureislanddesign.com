import "server-only";
import { env } from "./env";
import { HttpError } from "./http";

/** Cloudflare Turnstile (privacy-friendly CAPTCHA) — server-side token check. */
export async function verifyTurnstile(token: string | undefined, ip: string): Promise<void> {
  const secret = env().TURNSTILE_SECRET_KEY;
  if (!secret) {
    if (env().NODE_ENV === "production") throw new HttpError(500, "captcha_misconfigured");
    return; // dev/test without keys
  }
  if (!token) throw new HttpError(400, "captcha_required", "Please complete the verification check.");
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: new URLSearchParams({ secret, response: token, remoteip: ip }),
    signal: AbortSignal.timeout(8_000),
  });
  const j = (await res.json().catch(() => ({}))) as { success?: boolean };
  if (!j.success) throw new HttpError(403, "captcha_failed", "Verification failed — please try again.");
}
