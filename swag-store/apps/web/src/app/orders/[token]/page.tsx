import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { brand } from "@config/brand.config";
import { db } from "@/lib/db";
import { brandQrSvg } from "@/lib/qr";
import { centsToDecimal, formatUsd } from "@/lib/pricing";
import { STATUS_LABEL } from "@/lib/order-state";
import { orderTokenParam } from "@/lib/validation";
import { CodVerify } from "./CodVerify";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Buyer order page, addressed by a 256-bit access token (no accounts, no enumeration). */
export default async function OrderPage({ params }: { params: Promise<{ token: string }> }) {
  const parsed = orderTokenParam.safeParse((await params).token);
  if (!parsed.success) notFound();
  const o = await db.order.findUnique({ where: { accessToken: parsed.data }, include: { items: true } });
  if (!o) notFound();

  const tag = brand.payments.cashApp.cashtag.replace(/^\$/, "");
  const manual = o.status === "AWAITING_MANUAL_PAYMENT";
  const qr = manual ? await brandQrSvg(`https://cash.app/$${encodeURIComponent(tag)}/${centsToDecimal(o.totalCents)}`, "cream") : null;
  const paidLike = ["PAID", "COD_CONFIRMED", "PACKING", "READY_FOR_PICKUP", "SHIPPED", "COMPLETED"].includes(o.status);

  return (
    <div className="container-pid max-w-3xl py-12">
      <p className="eyebrow">Order {o.reference}</p>
      <h1 className="mt-2 text-4xl">{paidLike ? "Thank you — your order is in" : manual ? "Almost there" : STATUS_LABEL[o.status]}</h1>
      <hr className="gold-rule my-5" />
      <p className="text-lg">Status: <strong>{STATUS_LABEL[o.status]}</strong></p>

      {manual && qr && (
        <section className="mt-8 rounded-md bg-white p-6 text-center shadow-md" aria-labelledby="pay-h">
          <h2 id="pay-h" className="text-2xl">Pay {formatUsd(o.totalCents)} with Cash App</h2>
          <figure className="mx-auto my-6 w-[240px] min-w-[220px]">
            <div className="rounded-md bg-cream p-2" role="img" aria-label={`QR code to pay $${tag} in Cash App`} dangerouslySetInnerHTML={{ __html: qr }} />
            <figcaption className="mt-2 font-bold text-navy">Scan to pay</figcaption>
            <p className="font-display text-xl text-navy">${tag}</p>
          </figure>
          <p>In the <strong>“For”</strong> note, enter your order code:</p>
          <p className="my-2 font-display text-3xl tracking-widest text-navy">{o.reference}</p>
          <p className="text-sm text-ink-muted">We're holding your items until {o.reservedUntil?.toLocaleString("en-US", { timeZone: brand.store.timezone, dateStyle: "medium", timeStyle: "short" })}. We'll email you as soon as we match your payment.</p>
          <a href={`https://cash.app/$${encodeURIComponent(tag)}/${centsToDecimal(o.totalCents)}`} className="btn btn-gold mt-4" rel="noopener noreferrer">Open Cash App</a>
        </section>
      )}

      {o.status === "COD_UNVERIFIED" && <CodVerify token={o.accessToken} />}
      {o.status === "COD_CONFIRMED" && <p className="mt-6">You'll pay {formatUsd(o.totalCents)} in person. {brand.fulfillment.localPickup.instructions}</p>}
      {o.trackingNumber && <p className="mt-6">Tracking number: <strong>{o.trackingNumber}</strong></p>}

      <section className="mt-10">
        <h2 className="text-2xl">Summary</h2>
        <ul className="mt-3 divide-y divide-cream-dark">
          {o.items.map((i) => <li key={i.id} className="flex justify-between py-2"><span>{i.quantity} × {i.name}</span><span>{formatUsd(i.unitPriceCents * i.quantity)}</span></li>)}
        </ul>
        <dl className="mt-3 space-y-1 text-sm">
          <div className="flex justify-between"><dt>Shipping</dt><dd>{formatUsd(o.shippingCents)}</dd></div>
          <div className="flex justify-between"><dt>NC sales tax</dt><dd>{formatUsd(o.taxCents)}</dd></div>
          <div className="flex justify-between border-t-2 border-gold pt-2 text-lg font-bold text-navy"><dt>Total</dt><dd>{formatUsd(o.totalCents)}</dd></div>
        </dl>
      </section>

      <section className="on-navy mt-12 rounded-md bg-navy p-8">
        <p className="eyebrow !text-sage-light">From the studio</p>
        <h2 className="mt-2 text-2xl">Ready for refined cabinetry?</h2>
        <p className="mt-2 text-cream">Not house painters. Cabinet specialists. We'd love to see your kitchen or bath.</p>
        <a href={brand.crossLink.href} className="btn btn-gold mt-5">{brand.crossLink.label}</a>
      </section>
    </div>
  );
}
