import { brand } from "@config/brand.config";

/** Text badges (no third-party logo files to license or allowlist). */
const LABELS: Record<string, string> = { paypal: "PayPal", venmo: "Venmo", cashapp: "Cash App", cod: "Local Pickup · Pay in Person" };

export function PaymentBadges({ tone = "light" }: { tone?: "light" | "dark" }) {
  const cls = tone === "dark" ? "border-cream-dark text-cream" : "border-navy-light text-navy";
  return (
    <ul aria-label="Accepted payment methods" className="flex flex-wrap gap-2">
      {brand.payments.enabled.map((m) => (
        <li key={m} className={`rounded-full border px-3 py-1 text-xs font-bold ${cls}`}>{LABELS[m]}</li>
      ))}
    </ul>
  );
}
