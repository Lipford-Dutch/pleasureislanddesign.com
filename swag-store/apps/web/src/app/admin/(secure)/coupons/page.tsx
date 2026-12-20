import { db } from "@/lib/db";
import { formatUsd } from "@/lib/pricing";
import { CouponForm } from "./form";

export default async function CouponsPage() {
  const coupons = await db.coupon.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  const now = new Date();
  return (
    <div>
      <h1 className="text-3xl">Promo codes</h1>
      <p className="mt-2 text-sm text-ink-muted">Brand Kit rule: every promotion states an expiry date and its terms. Owner role required to create.</p>
      <CouponForm />
      <table className="mt-8 w-full text-left text-sm">
        <thead><tr className="border-b-2 border-gold">{["Code", "Discount", "Min. subtotal", "Used", "Expires", "Terms"].map((h) => <th key={h} scope="col" className="py-2 pr-3">{h}</th>)}</tr></thead>
        <tbody>
          {coupons.map((c) => (
            <tr key={c.id} className={`border-b border-cream-dark odd:bg-white ${c.expiresAt < now ? "text-ink-muted" : ""}`}>
              <th scope="row" className="py-2 pr-3 font-mono">{c.code}</th>
              <td className="py-2 pr-3">{c.percentOff ? `${c.percentOff}%` : formatUsd(c.amountOffCents ?? 0)}</td>
              <td className="py-2 pr-3">{formatUsd(c.minSubtotalCents)}</td>
              <td className="py-2 pr-3">{c.redemptions}{c.maxRedemptions ? ` / ${c.maxRedemptions}` : ""}</td>
              <td className="py-2 pr-3">{c.expiresAt.toLocaleDateString("en-US", { timeZone: "America/New_York" })}{c.expiresAt < now && " (expired)"}</td>
              <td className="py-2 pr-3 text-xs">{c.terms}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
