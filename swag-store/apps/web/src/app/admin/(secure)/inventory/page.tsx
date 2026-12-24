import { brand } from "@config/brand.config";
import { db } from "@/lib/db";
import { formatUsd } from "@/lib/pricing";
import { InventoryRow, PublishToggle } from "./row";

export default async function InventoryPage() {
  const products = await db.product.findMany({ orderBy: { name: "asc" }, include: { images: { select: { kind: true } }, variants: { orderBy: [{ color: "asc" }, { sku: "asc" }] } } });
  return (
    <div>
      <h1 className="text-3xl">Inventory</h1>
      <p className="mt-2 text-sm text-ink-muted">Adjustments are relative (+received / −damaged) and logged to the audit trail. Low-stock threshold: {brand.inventory.lowStockThreshold}.</p>
      {products.map((p) => (
        <section key={p.id} className="mt-8">
          <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl">{p.name} {!p.active && <span className="ml-2 rounded-full bg-cream-dark px-2 text-xs text-ink-muted">hidden</span>}</h2>
          <PublishToggle productId={p.id} active={p.active} aiImages={p.images.filter((i) => i.kind === "ai").length}
            available={p.variants.reduce((n, v) => n + v.stockOnHand - v.stockReserved, 0)} />
          </div>
          <table className="mt-2 w-full text-left text-sm">
            <thead><tr className="border-b-2 border-gold">{["SKU", "Variant", "Price", "On hand", "Reserved", "Available", "Adjust"].map((h) => <th key={h} scope="col" className="py-2 pr-3">{h}</th>)}</tr></thead>
            <tbody>
              {p.variants.map((v) => {
                const avail = v.stockOnHand - v.stockReserved;
                return (
                  <tr key={v.id} className="border-b border-cream-dark odd:bg-white">
                    <th scope="row" className="py-2 pr-3 font-mono text-xs">{v.sku}</th>
                    <td className="py-2 pr-3">{[v.color, v.size].filter(Boolean).join(" · ")}</td>
                    <td className="py-2 pr-3">{formatUsd(v.priceCents)}</td>
                    <td className="py-2 pr-3">{v.stockOnHand}</td>
                    <td className="py-2 pr-3">{v.stockReserved}</td>
                    <td className={`py-2 pr-3 font-bold ${avail <= brand.inventory.lowStockThreshold ? "text-danger" : ""}`}>{avail}</td>
                    <td className="py-2 pr-3"><InventoryRow variantId={v.id} priceCents={v.priceCents} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
