"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { cart, useCart } from "@/components/cart-store";
import { ProductImage } from "@/components/ProductImage";

type Line = { variantId: string; quantity: number; name: string; slug: string; color: string | null; size: string | null; unitPriceCents: number; available: number; image: string | null; imageKind: string };
const usd = (c: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(c / 100);

export default function CartPage() {
  const items = useCart();
  const [lines, setLines] = useState<Line[] | null>(null);
  useEffect(() => {
    if (!items.length) { setLines([]); return; }
    fetch("/api/cart", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items }) })
      .then((r) => r.json()).then((j) => setLines(j.lines ?? []));
  }, [items]);

  if (lines === null) return <div className="container-pid py-20" aria-busy="true">Loading your bag…</div>;
  if (!lines.length) return (
    <div className="container-pid py-20"><h1 className="text-3xl">Your bag is empty</h1><Link href="/" className="btn btn-gold mt-6">Browse the shop</Link></div>
  );
  const subtotal = lines.reduce((s, l) => s + l.unitPriceCents * l.quantity, 0);
  return (
    <div className="container-pid py-12">
      <h1 className="text-4xl">Your bag</h1>
      <hr className="gold-rule my-5" />
      <ul className="divide-y divide-cream-dark">
        {lines.map((l) => (
          <li key={l.variantId} className="grid grid-cols-[96px_1fr_auto] items-center gap-4 py-5">
            {l.image ? <ProductImage basePath={l.image} alt={l.name} kind={l.imageKind} sizes="96px" /> : <div />}
            <div>
              <Link href={`/products/${l.slug}`} className="font-display text-lg text-navy">{l.name}</Link>
              <p className="text-sm text-ink-muted">{[l.color, l.size].filter(Boolean).join(" · ")}</p>
              {l.quantity > l.available && <p className="text-sm text-danger">Only {l.available} available</p>}
              <label className="mt-2 inline-flex items-center gap-2 text-sm">Qty
                <input type="number" min={0} max={Math.min(25, l.available)} value={l.quantity} onChange={(e) => cart.set(l.variantId, Number(e.target.value))}
                  className="w-16 rounded-sm border-2 border-cream-dark px-2 py-1" />
              </label>
              <button type="button" onClick={() => cart.set(l.variantId, 0)} className="ml-4 text-sm text-navy underline">Remove</button>
            </div>
            <p className="font-bold">{usd(l.unitPriceCents * l.quantity)}</p>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-col items-end gap-3">
        <p className="text-lg">Subtotal <strong>{usd(subtotal)}</strong></p>
        <p className="text-sm text-ink-muted">Shipping and NC sales tax are calculated at checkout.</p>
        <Link href="/checkout" className="btn btn-gold">Checkout</Link>
      </div>
    </div>
  );
}
