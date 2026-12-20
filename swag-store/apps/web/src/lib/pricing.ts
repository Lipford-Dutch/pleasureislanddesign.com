import { brand } from "@config/brand.config";

/** Pure, deterministic money math. Integer cents only; no floats touch totals. */
export type Fulfillment = "SHIP" | "LOCAL_PICKUP" | "LOCAL_DELIVERY";
export interface PricedLine { variantId: string; sku: string; name: string; unitPriceCents: number; quantity: number }
export interface CouponRule { code: string; percentOff: number | null; amountOffCents: number | null; minSubtotalCents: number }
export interface Quote {
  lines: PricedLine[];
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  taxRateBps: number;
  taxCents: number;
  totalCents: number;
}

export function isServiceZip(zip: string): boolean {
  return brand.fulfillment.serviceZips.includes(zip);
}

/** NC destination tax only. Out-of-state shipments: 0 (confirm nexus with your CPA). */
export function taxRateBps(zip: string, state: string | undefined, fulfillment: Fulfillment): number {
  const inNC = fulfillment !== "SHIP" || (state ?? "NC") === "NC";
  if (!inNC) return 0;
  return brand.tax.zipRatesBps[zip] ?? brand.tax.defaultRateBps;
}

export function shippingCents(fulfillment: Fulfillment, merchCents: number): number {
  const f = brand.fulfillment;
  switch (fulfillment) {
    case "LOCAL_PICKUP": return 0;
    case "LOCAL_DELIVERY":
      return f.localDelivery.freeOverCents != null && merchCents >= f.localDelivery.freeOverCents ? 0 : f.localDelivery.feeCents;
    case "SHIP":
      return f.shipping.freeOverCents != null && merchCents >= f.shipping.freeOverCents ? 0 : f.shipping.flatRateCents;
  }
}

/** Round half away from zero on basis points — matches NC DOR per-invoice rounding. */
const applyBps = (cents: number, bps: number) => Math.round((cents * bps) / 10_000);

export function computeQuote(args: {
  lines: PricedLine[]; fulfillment: Fulfillment; zip: string; state?: string; coupon?: CouponRule | null;
}): Quote {
  const subtotalCents = args.lines.reduce((s, l) => s + l.unitPriceCents * l.quantity, 0);
  let discountCents = 0;
  const c = args.coupon;
  if (c && subtotalCents >= c.minSubtotalCents) {
    discountCents = c.percentOff ? applyBps(subtotalCents, c.percentOff * 100) : (c.amountOffCents ?? 0);
    discountCents = Math.min(discountCents, subtotalCents);
  }
  const merch = subtotalCents - discountCents;
  const ship = shippingCents(args.fulfillment, merch);
  const rate = taxRateBps(args.zip, args.state, args.fulfillment);
  const taxable = merch + (brand.tax.taxShipping ? ship : 0);
  const taxCents = applyBps(taxable, rate);
  return { lines: args.lines, subtotalCents, discountCents, shippingCents: ship, taxRateBps: rate, taxCents, totalCents: merch + ship + taxCents };
}

export const formatUsd = (cents: number) =>
  new Intl.NumberFormat(brand.store.locale, { style: "currency", currency: brand.store.currency }).format(cents / 100);
export const centsToDecimal = (cents: number) => (cents / 100).toFixed(2);
