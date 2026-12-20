import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { env } from "./env";
import { logger } from "./logger";

export class HttpError extends Error {
  constructor(public status: number, public code: string, message?: string) { super(message ?? code); }
}

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

/** Client IP from X-Forwarded-For, trusting exactly TRUST_PROXY_HOPS proxies (Nginx = 1). */
export function clientIp(req: NextRequest): string {
  const hops = env().TRUST_PROXY_HOPS;
  const xff = (req.headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return (hops > 0 ? xff[xff.length - hops] : undefined) ?? "0.0.0.0";
}

const MAX_BODY = 32 * 1024;
export async function parseJson<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  const ct = req.headers.get("content-type") ?? "";
  if (!ct.startsWith("application/json")) throw new HttpError(415, "unsupported_media_type");
  const text = await req.text();
  if (text.length > MAX_BODY) throw new HttpError(413, "payload_too_large");
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new HttpError(400, "invalid_json"); }
  return schema.parse(raw);
}

/** Same-origin check for state-changing browser requests (defense in depth with SameSite + CSRF tokens). */
export function assertSameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).origin !== new URL(env().APP_URL).origin) throw new HttpError(403, "bad_origin");
}

/** Wrap a route handler: uniform error envelope, no stack traces or internals leaked. */
export function route<C>(handler: (req: NextRequest, ctx: C) => Promise<Response>) {
  return async (req: NextRequest, ctx: C): Promise<Response> => {
    try {
      return await handler(req, ctx);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.code, message: e.message }, e.status);
      if (e instanceof ZodError) return json({ error: "validation_failed", issues: e.issues.map((i) => ({ path: i.path, message: i.message })) }, 422);
      logger.error("unhandled_route_error", { path: req.nextUrl.pathname, err: e });
      return json({ error: "internal_error" }, 500);
    }
  };
}
