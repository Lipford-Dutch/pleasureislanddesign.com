import "server-only";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual, createCipheriv, createDecipheriv } from "node:crypto";
import { env } from "./env";

export const sha256 = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");
export const hmacSha256 = (key: string | Buffer, data: string, enc: "hex" | "base64" = "hex") =>
  createHmac("sha256", key).update(data).digest(enc);

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a), bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** URL-safe random token (default 256 bits). */
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

/** 6-digit numeric one-time code from a CSPRNG. */
export const otpCode = () => randomInt(0, 1_000_000).toString().padStart(6, "0");

/** Pseudonymous identifier for IPs / emails in rate limits & logs (never store raw IPs). */
export const pseudonymize = (value: string) => hmacSha256(env().APP_HASH_PEPPER, value.trim().toLowerCase()).slice(0, 32);

// AES-256-GCM for TOTP secrets at rest.
export function encrypt(plain: string): string {
  const key = Buffer.from(env().APP_ENCRYPTION_KEY, "base64");
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), ct].map((b) => b.toString("base64url")).join(".");
}
export function decrypt(blob: string): string {
  const [iv, tag, ct] = blob.split(".").map((p) => Buffer.from(p, "base64url"));
  if (!iv || !tag || !ct) throw new Error("bad ciphertext");
  const d = createDecipheriv("aes-256-gcm", Buffer.from(env().APP_ENCRYPTION_KEY, "base64"), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(ct), d.final()]).toString("utf8");
}
