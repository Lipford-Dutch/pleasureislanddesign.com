import "server-only";
import { cookies, headers } from "next/headers";
import { hash, verify } from "@node-rs/argon2";
import { authenticator } from "otplib";
import type { AdminRole, AdminUser } from "@prisma/client";
import { db } from "../db";
import { decrypt, encrypt, hmacSha256, pseudonymize, randomToken, safeEqual, sha256 } from "../crypto";
import { HttpError } from "../http";
import { env } from "../env";

/**
 * Admin auth (ASVS L2 V2/V3):
 *  - Argon2id (OWASP params), generic error messages, per-account lockout + rate limits
 *  - TOTP MFA mandatory before any admin route (mfaPassed flag on the session)
 *  - Session token: 256-bit random in a __Host- cookie (HttpOnly, Secure, SameSite=Lax, Path=/);
 *    DB stores only sha256(token). 8h absolute lifetime; rotated on MFA.
 *  - CSRF: synchronizer token = HMAC(session.csrfSecret, sessionId) + Origin check
 *  - OIDC-ready: AdminUser.oidcSubject lets a Phase 2 SSO adapter create sessions the same way.
 */
const COOKIE = "__Host-pid_admin";
const SESSION_HOURS = 8;
const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;
authenticator.options = { window: 1, step: 30 };

export const hashPassword = (pw: string) => hash(pw, ARGON);

/** Real hash computed once so unknown-account logins cost the same as real ones. */
let dummyHash: Promise<string> | undefined;
const DUMMY = () => (dummyHash ??= hash(randomToken(16), ARGON));

export async function checkPassword(email: string, password: string): Promise<AdminUser> {
  const user = await db.adminUser.findUnique({ where: { email: email.toLowerCase() } });
  if (user?.lockedUntil && user.lockedUntil > new Date()) throw new HttpError(401, "invalid_credentials", "Invalid email or password.");
  // Always run argon2 so timing doesn't reveal whether the account exists.
  const ok = await verify(user?.passwordHash ?? (await DUMMY()), password).catch(() => false);
  if (!user || !ok) {
    if (user) {
      const failed = user.failedLogins + 1;
      await db.adminUser.update({ where: { id: user.id }, data: { failedLogins: failed, lockedUntil: failed >= 10 ? new Date(Date.now() + 30 * 60_000) : null } });
    }
    throw new HttpError(401, "invalid_credentials", "Invalid email or password.");
  }
  await db.adminUser.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
  return user;
}

export async function createSession(userId: string, mfaPassed: boolean): Promise<void> {
  const token = randomToken(32);
  const h = await headers();
  await db.adminSession.create({
    data: {
      id: sha256(token), userId, csrfSecret: randomToken(32), mfaPassed,
      expiresAt: new Date(Date.now() + SESSION_HOURS * 3600_000),
      ipHash: pseudonymize(h.get("x-forwarded-for") ?? ""), userAgent: (h.get("user-agent") ?? "").slice(0, 200),
    },
  });
  // Secure whenever the site itself is HTTPS. Only a plain-HTTP APP_URL (a LAN pilot) drops the
  // flag, because a browser would otherwise refuse to store the cookie and admin login would fail.
  const secure = env().APP_URL.startsWith("https://");
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: SESSION_HOURS * 3600 });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.adminSession.deleteMany({ where: { id: sha256(token) } });
  jar.delete(COOKIE);
}

async function currentSession() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const s = await db.adminSession.findUnique({ where: { id: sha256(token) }, include: { user: true } });
  if (!s || s.expiresAt < new Date()) return null;
  return s;
}

const RANK: Record<AdminRole, number> = { VIEWER: 0, STAFF: 1, OWNER: 2 };

/** Gate for every /admin page and /api/admin route. Pass `mutating` for state changes (CSRF + role). */
export async function requireAdmin(opts: { minRole?: AdminRole; csrfToken?: string | null; mutating?: boolean } = {}) {
  const s = await currentSession();
  if (!s || !s.mfaPassed) throw new HttpError(401, "unauthenticated");
  if (RANK[s.user.role] < RANK[opts.minRole ?? "VIEWER"]) throw new HttpError(403, "forbidden");
  if (opts.mutating) {
    const h = await headers();
    const origin = h.get("origin");
    if (!origin || new URL(origin).origin !== new URL(env().APP_URL).origin) throw new HttpError(403, "bad_origin");
    if (!opts.csrfToken || !safeEqual(opts.csrfToken, csrfFor(s))) throw new HttpError(403, "csrf_failed");
  }
  return { user: s.user, session: s, csrf: csrfFor(s) };
}

export async function pendingMfaSession() {
  const s = await currentSession();
  return s && !s.mfaPassed ? s : null;
}

const csrfFor = (s: { id: string; csrfSecret: string }) => hmacSha256(s.csrfSecret, s.id);

// ---- TOTP
export const newTotpSecret = () => authenticator.generateSecret(20);
export const totpUri = (email: string, secret: string) => authenticator.keyuri(email, "Pleasure Island Design Shop", secret);
export const storeTotp = (userId: string, secret: string) =>
  db.adminUser.update({ where: { id: userId }, data: { totpSecretEnc: encrypt(secret), totpEnabled: true } });

export async function completeMfa(code: string): Promise<AdminUser> {
  const s = await pendingMfaSession();
  if (!s || !s.user.totpSecretEnc) throw new HttpError(401, "unauthenticated");
  if (!/^\d{6}$/.test(code) || !authenticator.check(code, decrypt(s.user.totpSecretEnc))) {
    throw new HttpError(401, "invalid_code", "That code didn't work.");
  }
  // Rotate: drop the pre-MFA session and issue a fresh one (prevents session fixation).
  await db.adminSession.delete({ where: { id: s.id } });
  await createSession(s.userId, true);
  return s.user;
}
