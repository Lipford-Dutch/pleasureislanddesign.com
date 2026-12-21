import { brand } from "@config/brand.config";
import { env } from "@/lib/env";

/** Text badges (no third-party logo files to license or allowlist). */
const LABELS: Record<string, string> = { paypal: "PayPal", venmo: "Venmo", cashapp: "Cash App", cod: "Local Pickup · Pay in Person" };

/** Server component: never advertise a method checkout would refuse (PAYPAL_MODE / CASHAPP_MODE off). */
export function PaymentBadges({ tone = "light" }: { tone?: "light" | "dark" }) {
  const cls = tone === "dark" ? "border-cream-dark text-cream" : "border-navy-light text-navy";
  const offered = brand.payments.enabled.filter((m) =>
    (m === "paypal" || m === "venmo" ? env().PAYPAL_MODE === "on" : true) && (m === "cashapp" ? env().CASHAPP_MODE !== "off" : true));
  return (
    <ul aria-label="Accepted payment methods" className="flex flex-wrap gap-2">
      {offered.map((m) => (
        <li key={m} className={`rounded-full border px-3 py-1 text-xs font-bold ${cls}`}>{LABELS[m]}</li>
      ))}
    </ul>
  );
}
