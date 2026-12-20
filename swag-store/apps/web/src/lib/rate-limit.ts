import "server-only";
import { db } from "./db";
import { HttpError } from "./http";

/** Sliding-window limiter stored in Postgres (no Redis to operate at this scale).
 *  Nginx applies a coarse per-IP limit first (infra/nginx); this is the precise one. */
export const LIMITS = {
  checkout: { max: 10, windowSec: 600 },     // order creations per IP / 10 min
  capture: { max: 20, windowSec: 600 },
  codSend: { max: 3, windowSec: 3600 },      // verification codes per email / hour
  codVerify: { max: 10, windowSec: 3600 },
  login: { max: 5, windowSec: 900 },          // per account AND per IP
  webhook: { max: 600, windowSec: 60 },
} as const;
export type LimitName = keyof typeof LIMITS;

export async function rateLimit(name: LimitName, subject: string): Promise<void> {
  const { max, windowSec } = LIMITS[name];
  const bucket = `${name}:${subject}`;
  const since = new Date(Date.now() - windowSec * 1000);
  const hits = await db.rateLimitHit.count({ where: { bucket, createdAt: { gte: since } } });
  if (hits >= max) throw new HttpError(429, "rate_limited", "Too many attempts. Please wait a few minutes and try again.");
  await db.rateLimitHit.create({ data: { bucket } });
}

/** Run from the cron job; keeps the table tiny. */
export const pruneRateLimits = () =>
  db.rateLimitHit.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 24 * 3600 * 1000) } } });
