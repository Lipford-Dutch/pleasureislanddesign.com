import { test } from "node:test";
import assert from "node:assert/strict";
import { computeQuote, taxRateBps, isServiceZip } from "./pricing";
import { canTransition, stockEffect } from "./order-state";

const line = (unit: number, qty: number) => ({ variantId: "v", sku: "S", name: "N", unitPriceCents: unit, quantity: qty });

test("server-side quote: subtotal, NC tax on goods + shipping, flat shipping", () => {
  const q = computeQuote({ lines: [line(2800, 2)], fulfillment: "SHIP", zip: "28401", state: "NC" });
  assert.equal(q.subtotalCents, 5600);
  assert.equal(q.shippingCents, 795);
  assert.equal(q.taxRateBps, 700);
  assert.equal(q.taxCents, Math.round((5600 + 795) * 0.07));
  assert.equal(q.totalCents, 5600 + 795 + q.taxCents);
});

test("free shipping threshold and pickup", () => {
  assert.equal(computeQuote({ lines: [line(4000, 2)], fulfillment: "SHIP", zip: "28401", state: "NC" }).shippingCents, 0);
  assert.equal(computeQuote({ lines: [line(500, 1)], fulfillment: "LOCAL_PICKUP", zip: "28401" }).shippingCents, 0);
});

test("out-of-state shipments carry no NC tax; Brunswick rate applies", () => {
  assert.equal(taxRateBps("10001", "NY", "SHIP"), 0);
  assert.equal(taxRateBps("28451", "NC", "SHIP"), 675);
});

test("coupon never exceeds subtotal", () => {
  const q = computeQuote({ lines: [line(500, 1)], fulfillment: "LOCAL_PICKUP", zip: "28401",
    coupon: { code: "X", percentOff: null, amountOffCents: 99999, minSubtotalCents: 0 } });
  assert.equal(q.discountCents, 500);
  assert.equal(q.totalCents, 0);
});

test("service-area ZIP allowlist", () => {
  assert.ok(isServiceZip("28428"));
  assert.ok(!isServiceZip("27601"));
});

test("state machine forbids skipping payment and double refunds", () => {
  assert.ok(canTransition("AWAITING_MANUAL_PAYMENT", "PAID"));
  assert.ok(!canTransition("COD_UNVERIFIED", "PACKING"));
  assert.ok(!canTransition("REFUNDED", "REFUNDED"));
  assert.equal(stockEffect("AWAITING_PAYMENT", "PAID"), "commit");
  assert.equal(stockEffect("AWAITING_MANUAL_PAYMENT", "CANCELLED"), "release");
  assert.equal(stockEffect("READY_FOR_PICKUP", "CANCELLED"), "restock");
});
