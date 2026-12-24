"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ActionButton, useAdmin, useAdminFetch } from "../client";

export function InventoryRow({ variantId, priceCents }: { variantId: string; priceCents: number }) {
  const post = useAdminFetch();
  const router = useRouter();
  const { role } = useAdmin();
  const [delta, setDelta] = useState("");
  const [price, setPrice] = useState((priceCents / 100).toFixed(2));
  const [err, setErr] = useState<string | null>(null);
  if (role === "VIEWER") return null;
  return (
    <form className="flex flex-wrap items-center gap-2" onSubmit={async (e) => {
      e.preventDefault(); setErr(null);
      const reason = window.prompt("Reason for this change (logged):");
      if (!reason) return;
      const newPrice = Math.round(Number(price) * 100);
      try {
        await post("/api/admin/inventory", { variantId, reason, delta: delta ? Number(delta) : undefined, priceCents: role === "OWNER" && newPrice !== priceCents ? newPrice : undefined });
        setDelta(""); router.refresh();
      } catch (x) { setErr((x as Error).message); }
    }}>
      <input aria-label="Stock adjustment" value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="+/−" inputMode="numeric" className="w-16 rounded-sm border-2 border-cream-dark px-2 py-1" />
      {role === "OWNER" && <input aria-label="Price (USD)" value={price} onChange={(e) => setPrice(e.target.value)} className="w-20 rounded-sm border-2 border-cream-dark px-2 py-1" />}
      <button className="btn btn-navy !min-h-0 !px-3 !py-1 text-xs">Save</button>
      {err && <span role="alert" className="text-xs text-danger">{err}</span>}
    </form>
  );
}

/** Publish / Hide. Warns when a listing still relies on AI illustrations or has nothing in stock. */
export function PublishToggle({ productId, active, aiImages, available }: { productId: string; active: boolean; aiImages: number; available: number }) {
  const post = useAdminFetch();
  const { role } = useAdmin();
  if (role !== "OWNER") return null;
  const warnings = [aiImages > 0 && `${aiImages} image(s) are still AI illustrations`, available <= 0 && "nothing is in stock"].filter(Boolean);
  const confirm = active ? "Hide this product from the shop?" : `Publish this product to the shop?${warnings.length ? `\n\nNote: ${warnings.join(" and ")}.` : ""}`;
  return <ActionButton label={active ? "Hide" : "Publish"} tone={active ? "outline" : "gold"} confirm={confirm} run={() => post("/api/admin/products", { productId, active: !active })} />;
}
