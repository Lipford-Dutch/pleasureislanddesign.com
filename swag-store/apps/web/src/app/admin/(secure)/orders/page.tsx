import type { OrderStatus, PaymentMethod, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { formatUsd } from "@/lib/pricing";
import { STATUS_LABEL } from "@/lib/order-state";
import { OrderActions } from "./actions";

const METHOD_LABEL: Record<PaymentMethod, string> = { PAYPAL: "PayPal", VENMO: "Venmo", CASHAPP_AUTOMATED: "Cash App Pay", CASHAPP_MANUAL: "Cash App $", COD: "COD / Pickup" };
const NEEDS_ACTION: OrderStatus[] = ["AWAITING_MANUAL_PAYMENT", "COD_CONFIRMED", "PAID", "PACKING", "READY_FOR_PICKUP"];

const badge = (s: OrderStatus) =>
  ["PAID", "COD_CONFIRMED", "COMPLETED"].includes(s) ? "bg-success text-white"
  : ["AWAITING_MANUAL_PAYMENT", "COD_UNVERIFIED", "AWAITING_PAYMENT"].includes(s) ? "bg-gold text-navy-dark"
  : ["CANCELLED", "REFUNDED"].includes(s) ? "bg-cream-dark text-ink-muted" : "bg-navy text-white";

export default async function OrdersQueue({ searchParams }: { searchParams: Promise<{ status?: string; method?: string; q?: string }> }) {
  const sp = await searchParams;
  const where: Prisma.OrderWhereInput = {};
  if (sp.status === "action") where.status = { in: NEEDS_ACTION };
  else if (sp.status && sp.status in STATUS_LABEL) where.status = sp.status as OrderStatus;
  if (sp.method && sp.method in METHOD_LABEL) where.paymentMethod = sp.method as PaymentMethod;
  if (sp.q && /^PID-\d{4,6}$/i.test(sp.q)) where.reference = sp.q.toUpperCase();

  const [orders, lowStock] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, include: { items: true, transactions: { orderBy: { createdAt: "desc" }, take: 1 } } }),
    db.$queryRaw<{ sku: string; avail: number }[]>`SELECT sku, ("stockOnHand" - "stockReserved")::int AS avail FROM "Variant" WHERE active AND "stockOnHand" - "stockReserved" <= 5 ORDER BY avail LIMIT 10`,
  ]);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl">Order queue</h1>
        <a href="/api/admin/orders/export" className="btn btn-outline !min-h-0 !py-2 text-sm">Export CSV (90 days)</a>
      </div>
      {lowStock.length > 0 && (
        <p role="status" className="mt-4 rounded-md border-l-4 border-gold bg-white p-3 text-sm">
          <strong>Low stock:</strong> {lowStock.map((v) => `${v.sku} (${v.avail})`).join(", ")}
        </p>
      )}
      <form className="mt-6 flex flex-wrap gap-3 text-sm" method="get">
        <select name="status" defaultValue={sp.status ?? ""} className="rounded-sm border-2 border-cream-dark px-2 py-1" aria-label="Status filter">
          <option value="">All statuses</option><option value="action">Needs action</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select name="method" defaultValue={sp.method ?? ""} className="rounded-sm border-2 border-cream-dark px-2 py-1" aria-label="Payment method filter">
          <option value="">All methods</option>{Object.entries(METHOD_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input name="q" defaultValue={sp.q ?? ""} placeholder="PID-4821" className="rounded-sm border-2 border-cream-dark px-2 py-1" aria-label="Order reference" />
        <button className="btn btn-navy !min-h-0 !py-1">Filter</button>
      </form>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b-2 border-gold">
            {["Order", "Placed", "Customer", "Items", "Total", "Method", "Status", "Reconciliation", "Actions"].map((h) => <th key={h} scope="col" className="py-2 pr-3">{h}</th>)}
          </tr></thead>
          <tbody>
            {orders.map((o) => {
              const t = o.transactions[0];
              return (
                <tr key={o.id} className="border-b border-cream-dark align-top odd:bg-white">
                  <th scope="row" className="py-3 pr-3 font-display text-navy">{o.reference}</th>
                  <td className="py-3 pr-3">{o.createdAt.toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "short", timeStyle: "short" })}</td>
                  <td className="py-3 pr-3">{o.name}<br /><span className="text-ink-muted">{o.email}{o.phone ? ` · ${o.phone}` : ""}</span><br /><span className="text-ink-muted">{o.fulfillment.replace("_", " ").toLowerCase()} · {o.shipZip}</span></td>
                  <td className="py-3 pr-3">{o.items.map((i) => <div key={i.id}>{i.quantity}× {i.sku}</div>)}</td>
                  <td className="py-3 pr-3 font-bold">{formatUsd(o.totalCents)}</td>
                  <td className="py-3 pr-3"><span className="rounded-full border border-navy px-2 py-0.5 text-xs font-bold text-navy">{METHOD_LABEL[o.paymentMethod]}</span></td>
                  <td className="py-3 pr-3"><span className={`rounded-full px-2 py-0.5 text-xs font-bold ${badge(o.status)}`}>{STATUS_LABEL[o.status]}</span></td>
                  <td className="py-3 pr-3 text-xs">{t ? <>{t.status.replace("_", " ").toLowerCase()}<br /><span className="text-ink-muted">{t.providerRef ?? ""}{t.note ? ` · ${t.note}` : ""}</span></> : <span className="text-ink-muted">—</span>}</td>
                  <td className="py-3 pr-3"><OrderActions id={o.id} status={o.status} method={o.paymentMethod} totalCents={o.totalCents} fulfillment={o.fulfillment} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {orders.length === 0 && <p className="py-8 text-ink-muted">No orders match.</p>}
      </div>
    </div>
  );
}
