import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { brand } from "../../config/brand.config";
import { APPAREL_COLORS, collections, products, skuFor } from "../../prisma/catalog";

const PUBLIC = join(import.meta.dirname, "../../public/products");

test("every catalog image exists in all seven web sizes", () => {
  for (const p of products) for (const i of p.images)
    for (const f of ["600.avif", "600.webp", "1200.avif", "1200.webp", "2000.avif", "2000.webp", "2000.jpg"])
      assert.ok(existsSync(join(PUBLIC, `${i.base}-${f}`)), `${i.base}-${f}`);
});

test("SKUs, slugs and collections are consistent", () => {
  const skus = products.flatMap((p) => p.colors.flatMap((c) => p.sizes.map((s) => skuFor(p, c, s))));
  assert.equal(new Set(skus).size, skus.length);
  assert.equal(new Set(products.map((p) => p.slug)).size, products.length);
  for (const p of products) {
    assert.ok(collections.some((c) => c.slug === p.collection), p.slug);
    for (const i of p.images) if (i.color) assert.ok(p.colors.includes(i.color), `${p.slug}: ${i.color}`);
  }
});

test("copy follows the brand guardrails", () => {
  for (const p of products) {
    const copy = [p.name, p.description, p.careNotes ?? "", ...p.images.map((i) => i.alt)].join(" ");
    for (const w of [...brand.guardrails.bannedWords, ...brand.guardrails.bannedServices]) assert.ok(!copy.toLowerCase().includes(w), `${p.slug}: ${w}`);
    for (const re of brand.guardrails.bannedClaims) assert.ok(!re.test(copy), `${p.slug}: ${re}`);
  }
});

test("drafts never carry sellable stock, and AI images are only used on drafts", () => {
  for (const p of products) {
    if (p.draft) assert.equal(p.stock, 0, p.slug);
    if (p.images.some((i) => i.kind === "ai")) assert.ok(p.draft, p.slug);
  }
});

test("apparel shares the long-sleeve polo's colors, each with its own image", () => {
  const polo = products.find((p) => p.slug === "long-sleeve-performance-polo")!;
  assert.deepEqual(polo.colors, APPAREL_COLORS);
  for (const slug of ["mens-short-sleeve-polo", "womens-short-sleeve-polo", "mens-tank-top", "womens-tank-top", "fitted-painters-cap"]) {
    const p = products.find((x) => x.slug === slug)!;
    assert.deepEqual(p.colors, APPAREL_COLORS);
    assert.deepEqual(p.images.map((i) => i.color), APPAREL_COLORS);
  }
});
