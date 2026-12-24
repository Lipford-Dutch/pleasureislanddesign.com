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
        <div className="flex items-center gap-3">
          <CartLink />
          {/* Native disclosure: works without JavaScript and is keyboard accessible. */}
          <details className="relative lg:hidden">
            <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-sm border-2 border-navy-light px-3 text-sm font-bold [&::-webkit-details-marker]:hidden">Menu</summary>
            <nav aria-label="Mobile navigation" className="absolute right-0 top-full mt-2 w-56 rounded-md bg-navy-dark p-2 shadow-lg">
              <ul>
                {brand.nav.map((n) => (
                  <li key={n.label}><a href={n.href} className="block rounded-sm px-3 py-3 text-cream hover:bg-navy hover:text-gold-light" aria-current={n.href === "/" ? "page" : undefined}>{n.label}</a></li>
                ))}
              </ul>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
