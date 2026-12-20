import { brand } from "@config/brand.config";
import { PaymentBadges } from "./PaymentBadges";

export function SiteFooter() {
  const c = brand.contact;
  return (
    <footer className="mt-24 bg-navy-dark text-cream">
      <div className="container-pid grid gap-10 py-14 md:grid-cols-3">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={brand.logo.lockup.src} alt={brand.logo.lockup.alt} width={240} height={49} className="mb-4 h-auto w-[240px]" />
          <p className="font-display text-lg text-white">{brand.store.tagline}</p>
          <p className="text-sm text-cream-dark">{brand.store.secondaryTagline}</p>
        </div>
        <address className="not-italic text-sm leading-7">
          <p className="eyebrow !text-sage-light mb-2">Contact</p>
          <a href={brand.store.mainSiteUrl} className="block hover:text-gold-light">pleasureislanddesign.com</a>
          <a href={`tel:${c.phoneE164}`} className="block hover:text-gold-light">{c.phone}</a>
          <a href={`mailto:${c.email}`} className="block hover:text-gold-light">{c.email}</a>
          <a href={c.facebook.url} rel="noopener noreferrer" target="_blank" className="block hover:text-gold-light">Facebook {c.facebook.handle}</a>
          <a href={c.instagram.url} rel="noopener noreferrer" target="_blank" className="block hover:text-gold-light">Instagram {c.instagram.handle}</a>
          <span className="block">{c.serviceArea}</span>
        </address>
        <div>
          <p className="eyebrow !text-sage-light mb-2">Refined cabinetry, locally crafted</p>
          <p className="mb-4 text-sm">Thinking about your kitchen or bath? We'd love to see your space.</p>
          <a href={brand.crossLink.href} className="btn btn-gold">{brand.crossLink.label}</a>
          <div className="mt-8"><PaymentBadges tone="dark" /></div>
        </div>
      </div>
      <div className="border-t border-navy-light py-4 text-center text-xs text-cream-dark">
        © {new Date().getFullYear()} {brand.store.legalName}. All rights reserved.
      </div>
    </footer>
  );
}
