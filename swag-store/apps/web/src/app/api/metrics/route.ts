import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Optional Prometheus endpoint (text exposition format). Disabled unless METRICS_TOKEN is set;
 * Nginx additionally restricts /api/metrics to the internal network.
 */
export async function GET(req: NextRequest) {
  const token = env().METRICS_TOKEN;
  const auth = req.headers.get("authorization") ?? "";
  if (!token || !safeEqual(auth, `Bearer ${token}`)) return new Response("not found", { status: 404 });

  const [byStatus, lowStock, pendingManual] = await Promise.all([
    db.order.groupBy({ by: ["status"], _count: true }),
    db.$queryRaw<{ n: bigint }[]>`SELECT count(*)::bigint AS n FROM "Variant" WHERE active AND "stockOnHand" - "stockReserved" <= 5`,
    db.order.count({ where: { status: { in: ["AWAITING_MANUAL_PAYMENT", "COD_CONFIRMED"] } } }),
  ]);
  const lines = [
    "# HELP pid_orders_total Orders by status.",
    "# TYPE pid_orders_total gauge",
    ...byStatus.map((r) => `pid_orders_total{status="${r.status}"} ${r._count}`),
    "# HELP pid_variants_low_stock Active variants at or below the low-stock threshold.",
    "# TYPE pid_variants_low_stock gauge",
    `pid_variants_low_stock ${Number(lowStock[0]?.n ?? 0)}`,
    "# HELP pid_orders_awaiting_manual_action Orders needing an admin (manual Cash App / COD).",
    "# TYPE pid_orders_awaiting_manual_action gauge",
    `pid_orders_awaiting_manual_action ${pendingManual}`,
    "# HELP process_resident_memory_bytes Resident memory.",
    "# TYPE process_resident_memory_bytes gauge",
    `process_resident_memory_bytes ${process.memoryUsage().rss}`,
  ];
  return new Response(lines.join("\n") + "\n", { headers: { "Content-Type": "text/plain; version=0.0.4", "Cache-Control": "no-store" } });
}
