"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAdmin, useAdminFetch } from "../client";

export function CouponForm() {
  const { role } = useAdmin();
  const post = useAdminFetch();
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  if (role !== "OWNER") return null;
  return (
    <form className="mt-6 grid max-w-2xl gap-3 rounded-md bg-white p-5 shadow-md sm:grid-cols-2" onSubmit={async (e) => {
      e.preventDefault(); setErr(null);
      const f = new FormData(e.currentTarget);
      const kind = f.get("kind"); const value = Number(f.get("value"));
      try {
        await post("/api/admin/coupons", {
          code: f.get("code"), terms: f.get("terms"),
          expiresAt: new Date(`${f.get("expires")}T23:59:59-05:00`).toISOString(),
          minSubtotalCents: Math.round(Number(f.get("min") || 0) * 100),
          maxRedemptions: f.get("max") ? Number(f.get("max")) : undefined,
          ...(kind === "percent" ? { percentOff: value } : { amountOffCents: Math.round(value * 100) }),
        });
        (e.target as HTMLFormElement).reset(); router.refresh();
      } catch (x) { setErr((x as Error).message); }
    }}>
      <label className="grid gap-1 text-sm font-bold">Code<input name="code" required pattern="[A-Za-z0-9-]{3,24}" className="rounded-sm border-2 border-cream-dark px-2 py-1 font-normal uppercase" /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="grid gap-1 text-sm font-bold">Type<select name="kind" className="rounded-sm border-2 border-cream-dark px-2 py-1 font-normal"><option value="percent">% off</option><option value="amount">$ off</option></select></label>
        <label className="grid gap-1 text-sm font-bold">Value<input name="value" type="number" min="1" step="any" required className="rounded-sm border-2 border-cream-dark px-2 py-1 font-normal" /></label>
      </div>
      <label className="grid gap-1 text-sm font-bold">Expires (required)<input name="expires" type="date" required className="rounded-sm border-2 border-cream-dark px-2 py-1 font-normal" /></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="grid gap-1 text-sm font-bold">Min. subtotal $<input name="min" type="number" min="0" step="0.01" className="rounded-sm border-2 border-cream-dark px-2 py-1 font-normal" /></label>
        <label className="grid gap-1 text-sm font-bold">Max uses<input name="max" type="number" min="1" className="rounded-sm border-2 border-cream-dark px-2 py-1 font-normal" /></label>
      </div>
      <label className="grid gap-1 text-sm font-bold sm:col-span-2">Terms (required, shown to customers)<textarea name="terms" required minLength={20} maxLength={500} rows={2} placeholder="Valid on swag shop orders through Jan 31, 2027. One use per order; not combinable with other offers." className="rounded-sm border-2 border-cream-dark px-2 py-1 font-normal" /></label>
      <button className="btn btn-gold w-fit">Create promo code</button>
      {err && <p role="alert" className="text-danger sm:col-span-2">{err}</p>}
    </form>
  );
}
