import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { bySize, getProduct } from "@/lib/catalog";
import { formatUsd } from "@/lib/pricing";
import { ProductView } from "@/components/ProductView";

export const revalidate = 30;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  return p ? { title: p.name, description: p.description.slice(0, 155) } : {};
}

type SizeChart = { headers: string[]; rows: string[][] };

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = await getProduct((await params).slug);
  if (!p) notFound();
  const variants = [...p.variants].sort(bySize).map((v) => ({
    id: v.id, color: v.color, size: v.size, priceLabel: formatUsd(v.priceCents), available: Math.max(0, v.stockOnHand - v.stockReserved),
  }));
  const chart = p.sizeChart as SizeChart | null;
  const intro = (
    <>
      {p.collection && <p className="eyebrow">{p.collection.name}</p>}
      <h1 className="mt-2 text-4xl">{p.name}</h1>
      <hr className="gold-rule my-5" />
      <p className="text-lg">{p.description}</p>
    </>
  );
  const details = (
    <>
      {p.careNotes && (
        <section className="mt-10">
          <h2 className="text-xl">Care</h2>
          <p className="mt-2 text-ink-muted">{p.careNotes}</p>
        </section>
      )}
      {chart && (
        <section className="mt-8 overflow-x-auto">
          <h2 className="text-xl">Size chart</h2>
          <table className="mt-3 w-full text-left text-sm">
            <thead><tr>{chart.headers.map((h) => <th key={h} scope="col" className="border-b-2 border-gold py-2 pr-4">{h}</th>)}</tr></thead>
            <tbody>{chart.rows.map((r) => <tr key={r[0]} className="odd:bg-cream-dark">{r.map((c, i) => i === 0 ? <th key={i} scope="row" className="py-2 pr-4">{c}</th> : <td key={i} className="py-2 pr-4">{c}</td>)}</tr>)}</tbody>
          </table>
        </section>
      )}
    </>
  );
  return (
    <ProductView
      images={p.images.map((i) => ({ basePath: i.basePath, alt: i.alt, kind: i.kind, color: i.color }))}
      variants={variants}
      intro={intro}
      details={details}
    />
  );
}
