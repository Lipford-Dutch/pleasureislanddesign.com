import type { Metadata, Viewport } from "next";
import { brand } from "@config/brand.config";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import "@/styles/globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(brand.store.shopUrl),
  title: { default: `${brand.store.name} | Pleasure Island Design`, template: `%s | ${brand.store.name} — Pleasure Island Design` },
  description: "Crafted coastal apparel, trucker caps and drinkware from Pleasure Island Design — Wilmington's cabinet refinishing specialists.",
  icons: { icon: brand.logo.favicon, apple: brand.logo.appleTouchIcon },
  openGraph: { type: "website", siteName: brand.store.legalName },
};
export const viewport: Viewport = { themeColor: "#1E3A5F" };

/** Every page is rendered per request: the CSP nonce (middleware.ts) only works with dynamic rendering,
 *  and stock/prices must never be served from a stale build-time snapshot. */
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-cream font-body text-ink">
        <a href="#main" className="skip-link">Skip to main content</a>
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
