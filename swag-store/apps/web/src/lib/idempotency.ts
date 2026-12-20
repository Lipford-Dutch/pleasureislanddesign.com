import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { sha256 } from "./crypto";
import { HttpError, json } from "./http";

const KEY_RE = /^[A-Za-z0-9_-]{16,128}$/;

/**
 * Idempotency-Key semantics (IETF draft-ietf-httpapi-idempotency-key-header):
 *  - same key + same body  -> replay stored response
 *  - same key + other body -> 422
 *  - same key in flight    -> 409
 */
export async function withIdempotency(
  key: string | null, scope: string, body: unknown, run: () => Promise<{ status: number; body: unknown }>,
): Promise<Response> {
  if (!key || !KEY_RE.test(key)) throw new HttpError(400, "idempotency_key_required");
  const id = `${scope}:${key}`;
  const requestHash = sha256(JSON.stringify(body));
  // INSERT … ON CONFLICT DO NOTHING: a replay is a normal outcome, not a logged DB error.
  const { count } = await db.idempotencyKey.createMany({
    data: [{ key: id, scope, requestHash, lockedUntil: new Date(Date.now() + 60_000) }],
    skipDuplicates: true,
  });
  if (count === 0) {
    const existing = await db.idempotencyKey.findUniqueOrThrow({ where: { key: id } });
    if (existing.requestHash !== requestHash) throw new HttpError(422, "idempotency_key_reused");
    if (existing.responseCode != null) return json(existing.responseBody, existing.responseCode, { "Idempotent-Replayed": "true" });
    // Stale lock (crashed worker): take it over with compare-and-set so only one retry wins.
    const now = new Date();
    const took = await db.idempotencyKey.updateMany({
      where: { key: id, responseCode: null, OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }] },
      data: { lockedUntil: new Date(now.getTime() + 60_000) },
    });
    if (took.count === 0) throw new HttpError(409, "request_in_progress");
  }
  try {
    const res = await run();
    // Only cache deterministic outcomes; 5xx lets the client retry with the same key.
    if (res.status < 500) {
      await db.idempotencyKey.update({ where: { key: id }, data: { responseCode: res.status, responseBody: res.body as Prisma.InputJsonValue, lockedUntil: null } });
    }
    return json(res.body, res.status);
  } catch (e) {
    if (e instanceof HttpError && e.status < 500) {
      await db.idempotencyKey.update({ where: { key: id }, data: { responseCode: e.status, responseBody: { error: e.code, message: e.message }, lockedUntil: null } });
    } else {
      await db.idempotencyKey.delete({ where: { key: id } }).catch(() => {});
    }
    throw e;
  }
}
