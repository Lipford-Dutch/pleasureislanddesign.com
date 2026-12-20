import type { NextRequest } from "next/server";
import { assertSameOrigin, json, route } from "@/lib/http";
import { destroySession } from "@/lib/auth";

export const runtime = "nodejs";
export const POST = route(async (req: NextRequest) => {
  assertSameOrigin(req);
  await destroySession();
  return json({ ok: true });
});
