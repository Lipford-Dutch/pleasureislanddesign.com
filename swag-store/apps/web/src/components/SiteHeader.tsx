import Link from "next/link";
import { brand } from "@config/brand.config";
import { CartLink } from "./CartLink";

/**
 * Mirrors www.pleasureislanddesign.com's header on Deep Navy.
 * Logo guardrail: the full lockup needs >= 200px; below the `sm` breakpoint the
 * header swaps to the Badge Mark (>= 32px). Clear space = 25% of lockup height (padding).
 */
export function SiteHeader() {
  const { lockup, badge } = brand.logo;
  return (
    <header className="sticky top-0 z-50 bg-navy text-white shadow-md">
      <div className="bg-navy-dark text-cream text-xs">
        <div className="container-pid flex items-center justify-between py-2">
          <a href={brand.store.mainSiteUrl} className="font-bold hover:text-gold-light">← Back to Main Site</a>
          <span className="hidden sm:inline">{brand.contact.serviceArea} · <a href={`tel:${brand.contact.phoneE164}`} className="hover:text-gold-light">{brand.contact.phone}</a></span>
        </div>
      </div>
      <div className="container-pid flex items-center justify-between gap-4 py-3">
        <Link href="/" aria-label={`${brand.store.legalName} — ${brand.store.name} home`} className="shrink-0" style={{ padding: `${Math.round(lockup.height * 0.25 / 2)}px 0` }}>
          <picture>
            <source media="(min-width: 640px)" srcSet={lockup.src} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={badge.src} alt={lockup.alt} width={40} height={40} className="block h-10 w-10 sm:h-[52px] sm:w-[256px] object-contain" />
          </picture>
        </Link>
        <nav aria-label="Main navigation" className="hidden lg:block">
          <ul className="flex items-center gap-6 font-body text-sm">
            {brand.nav.map((n) => (
              <li key={n.label}>
                <a href={n.href} className="text-cream hover:text-gold-light" aria-current={n.href === "/" ? "page" : undefined}>{n.label}</a>
              </li>
            ))}
          </ul>
        </nav>
        <CartLink />
      </div>
    </header>
  );
}
