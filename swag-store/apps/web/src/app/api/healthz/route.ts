export const dynamic = "force-dynamic";
/** Liveness: process is up. No dependencies checked (so a DB blip doesn't trigger restarts). */
export function GET() {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
