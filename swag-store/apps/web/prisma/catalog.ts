/**
 * The product catalog: what `npm run db:seed` loads.
 * PRICES AND STOCK ARE PLACEHOLDERS. Set real values in /admin/inventory before launch.
 */
const APPAREL_SIZES = ["S", "M", "L", "XL", "2XL", "3XL"];
const WOMENS_SIZES = ["XS", "S", "M", "L", "XL", "2XL"];
const POLO_SIZE_CHART = {
  headers: ["Size", "Chest (in)", "Length (in)", "Sleeve (in)"],
  rows: [["S", "36–38", "27.5", "33"], ["M", "39–41", "28.5", "34"], ["L", "42–44", "29.5", "35"],
         ["XL", "45–47", "30.5", "36"], ["2XL", "48–50", "31.5", "37"], ["3XL", "51–53", "32.5", "38"]],
};

export type Img = { base: string; alt: string; color?: string; kind?: "photo" | "mockup" | "ai" };
export type Seed = {
  slug: string; name: string; collection: string; description: string; careNotes?: string;
  sizeChart?: object; featured?: boolean;
  /** Draft = created hidden with zero stock. Publish from /admin/inventory once real photos and stock exist. */
  draft?: boolean;
  colors: string[]; sizes: string[]; skuPrefix: string; priceCents: number; stock: number; images: Img[];
};

export const collections = [
  { slug: "coastal-crew-apparel", name: "Coastal Crew Apparel", blurb: "Refined performance layers for the studio and the dock.", sortOrder: 1 },
  { slug: "shop-studio-gear", name: "Shop & Studio Gear", blurb: "Caps and tools of the trade, straight from the job site.", sortOrder: 2 },
  { slug: "drinkware-stickers", name: "Drinkware & Stickers", blurb: "Keep it cold on the coast.", sortOrder: 3 },
  { slug: "home-gifts", name: "Home & Gifts", blurb: "Small pieces for the heart of the home.", sortOrder: 4 },
];

/** The three garment colors used across the apparel line. */
export const APPAREL_COLORS = ["Grey", "Olive", "Maroon"];

const byColor = (base: string, what: string): Img[] =>
  APPAREL_COLORS.map((c) => ({ base: `${base}-${c.toLowerCase()}`, alt: `${c} ${what} with the Pleasure Island Design logo`, color: c, kind: "ai" }));

/**
 * Drafts: illustrated with AI-generated renders until real samples are photographed.
 * To go live: replace the image files, change kind to "photo", re-seed, set price and stock, publish.
 * Descriptions stay generic on purpose; add fabric and care details from the supplier's spec sheet.
 */
const drafts: Seed[] = [
  {
    slug: "mens-short-sleeve-polo", name: "Men's Short-Sleeve Polo", collection: "coastal-crew-apparel", draft: true,
    description: "The warm-weather companion to our long-sleeve polo: a refined knit collar, three-button placket and the Pleasure Island Design lockup on the left chest.",
    colors: APPAREL_COLORS, sizes: APPAREL_SIZES, skuPrefix: "MPOLO-SS", priceCents: 3600, stock: 0, images: byColor("polo-mens-shortsleeve", "men's short-sleeve polo"),
  },
  {
    slug: "womens-short-sleeve-polo", name: "Women's Short-Sleeve Polo", collection: "coastal-crew-apparel", draft: true,
    description: "A tailored short-sleeve polo with a shaped waist, refined knit collar and the Pleasure Island Design lockup on the left chest.",
    colors: APPAREL_COLORS, sizes: WOMENS_SIZES, skuPrefix: "WPOLO-SS", priceCents: 3600, stock: 0, images: byColor("polo-womens-shortsleeve", "women's short-sleeve polo"),
  },
  {
    slug: "mens-tank-top", name: "Men's Tank Top", collection: "coastal-crew-apparel", draft: true,
    description: "An easy tank for coastal summers, with clean ribbed binding and the Pleasure Island Design lockup on the left chest.",
    colors: APPAREL_COLORS, sizes: APPAREL_SIZES, skuPrefix: "MTANK", priceCents: 2600, stock: 0, images: byColor("tank-mens", "men's tank top"),
  },
  {
    slug: "womens-tank-top", name: "Women's Tank Top", collection: "coastal-crew-apparel", draft: true,
    description: "A shaped tank with a scooped neckline, clean ribbed binding and the Pleasure Island Design lockup on the left chest.",
    colors: APPAREL_COLORS, sizes: WOMENS_SIZES, skuPrefix: "WTANK", priceCents: 2600, stock: 0, images: byColor("tank-womens", "women's tank top"),
  },
  {
    slug: "fitted-painters-cap", name: "Fitted Painter's Cap", collection: "shop-studio-gear", draft: true,
    description: "The classic painter's profile: a tall front panel, flat crown and short brim in a fitted cut, finished with the Pleasure Island Design lockup.",
    colors: APPAREL_COLORS, sizes: ["S/M", "L/XL"], skuPrefix: "CAP-PNT", priceCents: 2400, stock: 0, images: byColor("cap-painters", "fitted painter's cap"),
  },
  {
    slug: "wooden-paint-stirrers", name: "Wooden Paint Stirrers (Set of 3)", collection: "shop-studio-gear", draft: true,
    description: "Three wooden stir sticks with a shaped grip, printed with the Pleasure Island Design lockup. Ready for the next can.",
    colors: ["Natural Wood"], sizes: ["Set of 3"], skuPrefix: "STIR", priceCents: 600, stock: 0,
    images: [{ base: "paint-stirrers", alt: "Three wooden paint stirrers printed with the Pleasure Island Design logo", color: "Natural Wood", kind: "ai" }],
  },
  {
    slug: "painters-booties", name: "Painter's Booties (Pair)", collection: "shop-studio-gear", draft: true,
    description: "Slip-on shoe covers with a gathered elastic opening and the Pleasure Island Design lockup on the side. For keeping the job site's floors as cared for as its cabinets.",
    colors: ["White / Navy"], sizes: ["OSFA"], skuPrefix: "BOOT", priceCents: 800, stock: 0,
    images: [{ base: "painters-booties", alt: "Pair of white painter's booties with navy trim and the Pleasure Island Design logo", color: "White / Navy", kind: "ai" }],
  },
  {
    slug: "refrigerator-magnet", name: "Refrigerator Magnet", collection: "home-gifts", draft: true,
    description: "Our logo, phone number and website on a rounded-corner magnet, so the cabinet specialists are always close to the kitchen.",
    colors: ["Cream / Navy"], sizes: ["One size"], skuPrefix: "MAG", priceCents: 500, stock: 0,
    images: [{ base: "fridge-magnet", alt: "Refrigerator magnet with the Pleasure Island Design logo, (910) 444-1230 and pleasureislanddesign.com", color: "Cream / Navy", kind: "ai" }],
  },
];

/** Superseded listings: hidden on re-seed, kept so past orders still resolve. */
export const retiredSlugs = ["short-sleeve-performance-polo"];

export const slugPart = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, 6);
export const skuFor = (p: Pick<Seed, "skuPrefix">, color: string, size: string) => `${p.skuPrefix}-${slugPart(color)}-${slugPart(size)}`;

export const products: Seed[] = [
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
  ...drafts,
];
