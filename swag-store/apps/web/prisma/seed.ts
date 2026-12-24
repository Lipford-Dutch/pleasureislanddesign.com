/**
 * Loads prisma/catalog.ts into the database. Idempotent: upserts by slug / sku, and never
 * overwrites live prices, stock or publish state.
 *
 *   npm run db:seed                    drafts are created hidden with zero stock
 *   SEED_PREVIEW=1 npm run db:seed     drafts are visible with test stock (pilot only, never production)
 */
import { PrismaClient } from "@prisma/client";
import { collections, products, retiredSlugs, skuFor } from "./catalog";

const db = new PrismaClient();
const PREVIEW = process.env.SEED_PREVIEW === "1";

async function main() {
  for (const c of collections) await db.collection.upsert({ where: { slug: c.slug }, update: c, create: c });
  for (const p of products) {
    const col = await db.collection.findUniqueOrThrow({ where: { slug: p.collection } });
    const data = {
      name: p.name, description: p.description, careNotes: p.careNotes, sizeChart: p.sizeChart,
      featured: !!p.featured, collectionId: col.id,
    };
    // `active` is set on create only, so a re-seed never undoes a Publish/Hide made in admin.
    const active = !p.draft || PREVIEW;
    const prod = await db.product.upsert({ where: { slug: p.slug }, update: PREVIEW ? { ...data, active } : data, create: { slug: p.slug, ...data, active } });
    await db.productImage.deleteMany({ where: { productId: prod.id } });
    await db.productImage.createMany({
      data: p.images.map((i, n) => ({ productId: prod.id, basePath: `/products/${i.base}`, alt: i.alt, color: i.color, kind: i.kind ?? "photo", sortOrder: n })),
    });
    for (const color of p.colors) for (const size of p.sizes) {
      const sku = skuFor(p, color, size);
      await db.variant.upsert({
        where: { sku },
        update: {}, // never clobber live price/stock on re-seed
        create: { productId: prod.id, sku, color, size, priceCents: p.priceCents, stockOnHand: p.draft && PREVIEW ? 10 : p.stock },
      });
    }
  }
  await db.product.updateMany({ where: { slug: { in: retiredSlugs } }, data: { active: false } });
  const drafts = products.filter((p) => p.draft).length;
  console.log(`seeded ${products.length} products (${drafts} drafts ${PREVIEW ? "VISIBLE: preview mode" : "created hidden"})`);
}

main().finally(() => db.$disconnect());
