import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { clientIp, route } from "@/lib/http";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { pseudonymize } from "@/lib/crypto";
import { centsToDecimal } from "@/lib/pricing";

export const runtime = "nodejs";

/** CSV for bookkeeping. Cells are escaped AND neutralized against spreadsheet formula injection. */
const cell = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export const GET = route(async (req: NextRequest) => {
  const { user } = await requireAdmin({ minRole: "STAFF" });
  const from = new Date(req.nextUrl.searchParams.get("from") ?? Date.now() - 90 * 86400_000);
  const to = new Date(req.nextUrl.searchParams.get("to") ?? Date.now());
  const orders = await db.order.findMany({ where: { createdAt: { gte: from, lte: to } }, include: { items: true }, orderBy: { createdAt: "asc" } });
  const header = ["date", "reference", "status", "payment_method", "fulfillment", "zip", "items", "subtotal", "discount", "shipping", "tax_rate_pct", "tax", "total"];
  const rows = orders.map((o) => [
    o.createdAt.toISOString(), o.reference, o.status, o.paymentMethod, o.fulfillment, o.shipZip,
    o.items.map((i) => `${i.quantity}x ${i.sku}`).join("; "),
    centsToDecimal(o.subtotalCents), centsToDecimal(o.discountCents), centsToDecimal(o.shippingCents),
    (o.taxRateBps / 100).toFixed(2), centsToDecimal(o.taxCents), centsToDecimal(o.totalCents),
  ]);
  await audit(user.id, "orders.export_csv", "orders", { from: from.toISOString(), to: to.toISOString(), count: orders.length }, pseudonymize(clientIp(req)));
  const csv = [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="pid-orders-${to.toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" },
  });
});
