/**
 * brand.config.ts — the ONE file (plus src/styles/brand-tokens.css) you edit to
 * re-brand / white-label this storefront. Nothing brand-specific is hard-coded
 * anywhere else: components, emails, QR codes, CSP and payment adapters read
 * from here.
 *
 * Secrets (API keys, webhook secrets) NEVER go here — see .env.example.
 * Values here are public and ship to the browser.
 */

export type PaymentMethodId = "paypal" | "venmo" | "cashapp" | "cod";
export type CashAppMode = "automated" | "manual" | "off";

export interface BrandConfig {
  store: {
    name: string;
    legalName: string;
    tagline: string;
    secondaryTagline: string;
    shopUrl: string;
    mainSiteUrl: string;
    currency: "USD";
    locale: string;
    timezone: string;
  };
  contact: {
    phone: string;
    phoneE164: string;
    email: string;
    serviceArea: string;
    facebook: { handle: string; url: string };
    instagram: { handle: string; url: string };
  };
  logo: {
    /** Reversed full lockup for Deep Navy header. Never retype, recolor, stretch. */
    lockup: { src: string; width: number; height: number; alt: string };
    /** Badge mark: compact mobile header (<200px available), favicon, receipts. */
    badge: { src: string; minSizePx: number; alt: string };
    lockupMinWidthPx: number;
    favicon: string;
    appleTouchIcon: string;
  };
  nav: { label: string; href: string }[];
  crossLink: { label: string; href: string };
  payments: {
    enabled: PaymentMethodId[];
    cashApp: {
      mode: CashAppMode;
      cashtag: string; // public $Cashtag for manual mode
      manualHoldHours: number; // inventory reservation TTL
    };
    paypal: { brandName: string };
  };
  fulfillment: {
    shipping: { enabled: boolean; flatRateCents: number; freeOverCents: number | null };
    localPickup: {
      enabled: boolean;
      label: string;
      /** Shown only AFTER payment/COD verification, never in public markup. */
      instructions: string;
    };
    localDelivery: { enabled: boolean; feeCents: number; freeOverCents: number | null };
    /** ZIP allowlist for COD, pickup and local delivery. */
    serviceZips: string[];
    cod: { maxOrderCents: number; verificationTtlMinutes: number; maxOpenOrdersPerContact: number };
  };
  tax: {
    /** NC 4.75% state + county. New Hanover & Pender = 7.00% combined, Brunswick = 6.75%. */
    defaultRateBps: number;
    zipRatesBps: Record<string, number>;
    taxShipping: boolean; // NC taxes delivery charges on taxable goods
  };
  inventory: { lowStockThreshold: number };
  utm: { source: string; medium: string; campaign: string };
  guardrails: {
    aiImageLabel: string;
    mockupImageLabel: string;
    bannedWords: string[];
    bannedClaims: RegExp[];
    bannedServices: string[];
  };
}

const UTM = { source: "swag_shop", medium: "web", campaign: "storefront" } as const;
const utm = (url: string) =>
  `${url}${url.includes("?") ? "&" : "?"}utm_source=${UTM.source}&utm_medium=${UTM.medium}&utm_campaign=${UTM.campaign}`;

export const brand: BrandConfig = {
  store: {
    name: "The Swag Shop",
    legalName: "Pleasure Island Design LLC",
    tagline: "The Standard for Refined Cabinetry",
    secondaryTagline: "Not house painters. Cabinet specialists.",
    shopUrl: "https://shop.pleasureislanddesign.com",
    mainSiteUrl: "https://www.pleasureislanddesign.com",
    currency: "USD",
    locale: "en-US",
    timezone: "America/New_York",
  },
  contact: {
    phone: "(910) 444-1230",
    phoneE164: "+19104441230",
    email: "pleasureislanddesign@gmail.com",
    serviceArea: "Wilmington & Coastal NC",
    facebook: { handle: "/pidnrayment", url: "https://www.facebook.com/pidnrayment/" },
    instagram: { handle: "@pleasureislanddesign", url: "https://www.instagram.com/pleasureislanddesign/" },
  },
  logo: {
    lockup: { src: "/brand/pid-logo-v2-header.png", width: 330, height: 67, alt: "Pleasure Island Design" },
    badge: { src: "/brand/pid-logo-mark.svg", minSizePx: 32, alt: "Pleasure Island Design" },
    lockupMinWidthPx: 200,
    favicon: "/brand/favicon.ico",
    appleTouchIcon: "/brand/apple-touch-icon.png",
  },
  // Mirrors the main-site header so the shop feels like one site.
  nav: [
    { label: "Home", href: "https://www.pleasureislanddesign.com/#home" },
    { label: "Our Craft", href: "https://www.pleasureislanddesign.com/#process" },
    { label: "Services", href: "https://www.pleasureislanddesign.com/#services" },
    { label: "Gallery", href: "https://www.pleasureislanddesign.com/#gallery" },
    { label: "Blog", href: "https://www.pleasureislanddesign.com/blog/" },
    { label: "The Swag Shop", href: "/" },
    { label: "Contact", href: "https://www.pleasureislanddesign.com/#contact" },
  ],
  crossLink: {
    label: "Request a Free Consultation",
    // Query string must precede the fragment, or browsers drop the UTMs.
    href: utm("https://www.pleasureislanddesign.com/") + "#contact",
  },
  payments: {
    enabled: ["paypal", "venmo", "cashapp", "cod"],
    cashApp: { mode: "manual", cashtag: "$PleasureIslandDesign", manualHoldHours: 24 },
    paypal: { brandName: "Pleasure Island Design" },
  },
  fulfillment: {
    shipping: { enabled: true, flatRateCents: 795, freeOverCents: 7500 },
    localPickup: {
      enabled: true,
      label: "Free Local Pickup — Wilmington studio (curbside)",
      instructions: "We'll text you when your order is ready and confirm a curbside pickup window.",
    },
    localDelivery: { enabled: true, feeCents: 500, freeOverCents: 5000 },
    serviceZips: ["28428", "28449", "28480", "28401", "28403", "28405", "28409", "28411", "28412", "28451", "28425"],
    cod: { maxOrderCents: 15000, verificationTtlMinutes: 15, maxOpenOrdersPerContact: 2 },
  },
  tax: {
    defaultRateBps: 700,
    zipRatesBps: {
      // New Hanover County (7.00%)
      "28401": 700, "28403": 700, "28405": 700, "28409": 700, "28411": 700, "28412": 700,
      "28428": 700, "28449": 700, "28480": 700,
      // Brunswick County (6.75%)
      "28451": 675,
      // Pender County (7.00%)
      "28425": 700,
    },
    taxShipping: true,
  },
  inventory: { lowStockThreshold: 5 },
  utm: UTM,
  guardrails: {
    aiImageLabel: "Illustration (AI-generated)",
    mockupImageLabel: "Illustration · logo placement mockup",
    bannedWords: ["cheap", "budget", "bargain"],
    bannedClaims: [/\b\d+\+?\s*transformations\b/i, /\b5[- ]star\b/i, /#\s?1\b/, /\bbest in\b/i],
    bannedServices: ["cabinet repair", "refacing", "drawer upgrade", "wallpaper", "powder coat"],
  },
};

/** Lowercase-hyphen-safe UTM helper for QR codes, flyers and cross-links. */
export function withUtm(url: string, content?: string): string {
  const u = new URL(url);
  u.searchParams.set("utm_source", brand.utm.source);
  u.searchParams.set("utm_medium", brand.utm.medium);
  u.searchParams.set("utm_campaign", brand.utm.campaign);
  if (content) u.searchParams.set("utm_content", content.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
  return u.toString();
}

export default brand;
