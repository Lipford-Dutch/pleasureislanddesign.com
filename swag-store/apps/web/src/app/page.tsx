import Link from "next/link";
import { brand } from "@config/brand.config";
import { listCollections } from "@/lib/catalog";
import { formatUsd } from "@/lib/pricing";
import { ProductImage } from "@/components/ProductImage";
import { PaymentBadges } from "@/components/PaymentBadges";

export const revalidate = 60;

export default async function ShopHome() {
  const collections = await listCollections();
  return (
    <>
      <section className="on-navy bg-navy">
        <div className="container-pid py-16 md:py-24">
          <p className="eyebrow !text-sage-light">{brand.contact.serviceArea}</p>
          <h1 className="mt-3 max-w-3xl text-4xl">Crafted gear from the cabinet specialists</h1>
          <hr className="gold-rule my-6" />
          <p className="max-w-2xl text-lg text-cream">The same caps, polos and koozies our crew wears on every job — refined, coastal and made to be lived in.</p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <a href="#coastal-crew-apparel" className="btn btn-gold">Shop the collection</a>
            <PaymentBadges tone="dark" />
          </div>
        </div>
      </section>

      {collections.filter((c) => c.products.length > 0).map((c) => (
        <section key={c.id} id={c.slug} aria-labelledby={`h-${c.slug}`} className="container-pid pt-16">
          <p className="eyebrow">Collection</p>
          <h2 id={`h-${c.slug}`} className="text-3xl">{c.name}</h2>
          {c.blurb && <p className="mt-2 text-ink-muted">{c.blurb}</p>}
          <ul className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {c.products.map((p) => {
              const prices = p.variants.map((v) => v.priceCents);
              const from = prices.length ? Math.min(...prices) : null;
              const img = p.images[0];
              return (
                <li key={p.id}>
                  <Link href={`/products/${p.slug}`} className="group block rounded-md bg-white p-3 shadow-sm transition hover:shadow-lg">
                    {img && <ProductImage basePath={img.basePath} alt={img.alt} kind={img.kind} />}
                    <div className="px-1 pb-2 pt-4">
                      <h3 className="text-xl group-hover:text-navy-light">{p.name}</h3>
                      {from != null && <p className="mt-1 text-ink-muted">{prices.every((x) => x === from) ? formatUsd(from) : `From ${formatUsd(from)}`}</p>}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
