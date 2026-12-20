/**
 * Seed catalog from the cleaned product photos in public/products.
 * PRICES AND STOCK ARE PLACEHOLDERS — set real values in /admin/inventory before launch.
 * Run: npm run db:seed   (idempotent: upserts by slug / sku)
 */
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

const APPAREL_SIZES = ["S", "M", "L", "XL", "2XL", "3XL"];
const POLO_SIZE_CHART = {
  headers: ["Size", "Chest (in)", "Length (in)", "Sleeve (in)"],
  rows: [["S", "36–38", "27.5", "33"], ["M", "39–41", "28.5", "34"], ["L", "42–44", "29.5", "35"],
         ["XL", "45–47", "30.5", "36"], ["2XL", "48–50", "31.5", "37"], ["3XL", "51–53", "32.5", "38"]],
};

type Img = { base: string; alt: string; color?: string; kind?: "photo" | "mockup" };
type Seed = {
  slug: string; name: string; collection: string; description: string; careNotes?: string;
  sizeChart?: object; featured?: boolean; active?: boolean;
  colors: string[]; sizes: string[]; skuPrefix: string; priceCents: number; stock: number; images: Img[];
};

const collections = [
  { slug: "coastal-crew-apparel", name: "Coastal Crew Apparel", blurb: "Refined performance layers for the studio and the dock.", sortOrder: 1 },
  { slug: "shop-studio-gear", name: "Shop & Studio Gear", blurb: "Trucker caps worn by the crew on every job site.", sortOrder: 2 },
  { slug: "drinkware-stickers", name: "Drinkware & Stickers", blurb: "Keep it cold on the coast.", sortOrder: 3 },
];

const products: Seed[] = [
  {
    slug: "long-sleeve-performance-polo", name: "Long-Sleeve Performance Polo", collection: "coastal-crew-apparel", featured: true,
    description: "A crafted, moisture-wicking polo with a refined knit collar and three-button placket. Decorated with the Pleasure Island Design lockup on the left chest.",
    careNotes: "100% polyester. Machine wash cold, tumble dry low. Do not iron decoration.",
    sizeChart: POLO_SIZE_CHART, colors: ["Grey", "Olive", "Maroon"], sizes: APPAREL_SIZES, skuPrefix: "POLO-LS", priceCents: 4200, stock: 6,
    images: [
      { base: "polo-longsleeve-grey", alt: "Grey long-sleeve polo with Pleasure Island Design logo on left chest", color: "Grey", kind: "mockup" },
      { base: "polo-longsleeve-olive", alt: "Olive long-sleeve polo with Pleasure Island Design logo on left chest", color: "Olive", kind: "mockup" },
      { base: "polo-longsleeve-maroon", alt: "Maroon long-sleeve polo with Pleasure Island Design logo on left chest", color: "Maroon", kind: "mockup" },
      { base: "polo-longsleeve-olive-collar", alt: "Close-up of the olive polo's knit collar and placket", color: "Olive" },
    ],
  },
  {
    // Blank (undecorated) garment photo only — kept inactive until a decorated sample is photographed.
    slug: "short-sleeve-performance-polo", name: "Short-Sleeve Performance Polo", collection: "coastal-crew-apparel", active: false,
    description: "Lightweight short-sleeve polo for coastal summers.", careNotes: "100% polyester. Machine wash cold.",
    sizeChart: POLO_SIZE_CHART, colors: ["Maroon"], sizes: APPAREL_SIZES, skuPrefix: "POLO-SS", priceCents: 3600, stock: 0,
    images: [{ base: "polo-shortsleeve-maroon", alt: "Maroon short-sleeve polo", color: "Maroon" }],
  },
  {
    slug: "richardson-112-trucker-cap", name: "Richardson 112 Trucker Cap", collection: "shop-studio-gear", featured: true,
    description: "The crew's everyday cap: structured five-panel front, breathable mesh back and an adjustable snapback. Printed with the original spray-gun wordmark.",
    careNotes: "Spot clean only. Do not machine wash.",
    colors: ["Heather / Olive", "Black / White", "Olive / Grey", "Charcoal / Navy", "Blue / Grey"], sizes: ["OSFA"],
    skuPrefix: "CAP-112", priceCents: 2800, stock: 8,
    images: [
      { base: "hat-trucker-heather-olive", alt: "Heather grey and olive trucker cap", color: "Heather / Olive" },
      { base: "hat-trucker-black-white", alt: "Black and white trucker cap", color: "Black / White" },
      { base: "hat-trucker-olive-grey", alt: "Olive and grey trucker cap", color: "Olive / Grey" },
      { base: "hat-trucker-olive-grey-underside", alt: "Underside of the olive and grey trucker cap", color: "Olive / Grey" },
      { base: "hat-trucker-charcoal-navy", alt: "Charcoal trucker cap with navy mesh", color: "Charcoal / Navy" },
      { base: "hat-trucker-charcoal-navy-underside", alt: "Underside of the charcoal and navy trucker cap", color: "Charcoal / Navy" },
      { base: "hat-trucker-blue-grey", alt: "Coastal blue and grey trucker cap", color: "Blue / Grey" },
      { base: "hat-collection-lineup", alt: "The full lineup of Pleasure Island Design trucker caps" },
    ],
  },
  {
    slug: "foam-trucker-cap", name: "Foam-Front Trucker Cap", collection: "shop-studio-gear",
    description: "A classic foam-front trucker in a soft coastal pink with a white mesh back.",
    careNotes: "Spot clean only.", colors: ["Pink / White"], sizes: ["OSFA"], skuPrefix: "CAP-FOAM", priceCents: 2400, stock: 6,
    images: [{ base: "hat-foam-trucker-pink-white", alt: "Pink and white foam-front trucker cap", color: "Pink / White" }],
  },
  {
    slug: "can-koozie", name: "Neoprene Can Koozie", collection: "drinkware-stickers", featured: true,
    description: "Collapsible neoprene can cooler printed with the full Pleasure Island Design mark. Keeps a 12 oz can cold through a long day on the water.",
    careNotes: "Hand wash, air dry.", colors: ["Pink", "Royal Blue", "Navy", "Olive"], sizes: ["12 oz"],
    skuPrefix: "KOOZ", priceCents: 600, stock: 25,
    images: [
      { base: "koozie-pink", alt: "Pink neoprene can koozie with Pleasure Island Design logo", color: "Pink" },
      { base: "koozie-assorted-set", alt: "Assorted koozies in pink, royal blue, navy and olive" },
    ],
  },
];

const slugPart = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, 6);

async function main() {
  for (const c of collections) await db.collection.upsert({ where: { slug: c.slug }, update: c, create: c });
  for (const p of products) {
    const col = await db.collection.findUniqueOrThrow({ where: { slug: p.collection } });
    const data = {
      name: p.name, description: p.description, careNotes: p.careNotes, sizeChart: p.sizeChart,
      featured: !!p.featured, active: p.active ?? true, collectionId: col.id,
    };
    const prod = await db.product.upsert({ where: { slug: p.slug }, update: data, create: { slug: p.slug, ...data } });
    await db.productImage.deleteMany({ where: { productId: prod.id } });
    await db.productImage.createMany({
      data: p.images.map((i, n) => ({ productId: prod.id, basePath: `/products/${i.base}`, alt: i.alt, color: i.color, kind: i.kind ?? "photo", sortOrder: n })),
    });
    for (const color of p.colors) for (const size of p.sizes) {
      const sku = `${p.skuPrefix}-${slugPart(color)}-${slugPart(size)}`;
      await db.variant.upsert({
        where: { sku },
        update: {}, // never clobber live price/stock on re-seed
        create: { productId: prod.id, sku, color, size, priceCents: p.priceCents, stockOnHand: p.stock },
      });
    }
  }
  console.log("seeded", products.length, "products");
}

main().finally(() => db.$disconnect());
