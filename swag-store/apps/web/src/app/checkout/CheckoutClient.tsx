"use client";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { brand } from "@config/brand.config";
import { cart, useCart } from "@/components/cart-store";

/* ---- Minimal typings for PayPal JS SDK v6 + Turnstile (loaded at runtime) ---- */
type PPSession = { start: (opts: { presentationMode: "auto" | "popup" | "modal" }, order: Promise<{ orderId: string }>) => Promise<void> };
type PPInstance = {
  findEligibleMethods: (o: { currencyCode: string }) => Promise<{ isEligible: (m: "paypal" | "venmo") => boolean }>;
  createPayPalOneTimePaymentSession: (cb: PPCallbacks) => PPSession;
  createVenmoOneTimePaymentSession: (cb: PPCallbacks) => PPSession;
};
type PPCallbacks = { onApprove: (d: { orderId: string }) => Promise<void>; onCancel?: () => void; onError?: (e: unknown) => void };
declare global {
  interface Window {
    paypal?: { createInstance: (o: { clientId: string; components: string[]; pageType: string }) => Promise<PPInstance> };
    turnstile?: { render: (el: HTMLElement, o: { sitekey: string; callback: (t: string) => void; "expired-callback"?: () => void }) => string; reset: (id?: string) => void };
  }
}

type Method = "PAYPAL" | "VENMO" | "CASHAPP" | "COD";
type Fulfillment = "SHIP" | "LOCAL_PICKUP" | "LOCAL_DELIVERY";
type Quote = { subtotalCents: number; discountCents: number; shippingCents: number; taxCents: number; totalCents: number; taxRateBps: number; options: { localFulfillment: boolean; cod: boolean } };

const usd = (c: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(c / 100);
const newKey = () => crypto.randomUUID();

export function CheckoutClient({ nonce, paypal, turnstileSiteKey, cashAppMode }: {
  nonce: string; paypal: { clientId: string; sdkUrl: string } | null; turnstileSiteKey: string | null; cashAppMode: "automated" | "manual" | "off";
}) {
  // PayPal/Venmo disappear when PAYPAL_MODE=off, so the default must fall through to what is left.
  const fallbackMethod: Method = paypal ? "PAYPAL" : cashAppMode !== "off" ? "CASHAPP" : "COD";
  const router = useRouter();
  const items = useCart();
  const [f, setF] = useState({ name: "", email: "", phone: "", zip: "", line1: "", line2: "", city: "", state: "NC", coupon: "" });
  const [fulfillment, setFulfillment] = useState<Fulfillment>("SHIP");
  const [method, setMethod] = useState<Method>(fallbackMethod);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [eligible, setEligible] = useState({ paypal: false, venmo: false });
  const sdk = useRef<PPInstance | null>(null);
  const orderToken = useRef<string | null>(null);
  const captcha = useRef<{ token: string | null; id?: string }>({ token: null });
  const captchaEl = useRef<HTMLDivElement>(null);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const zipOk = /^\d{5}$/.test(f.zip);

  // Server-side quote whenever anything price-relevant changes.
  useEffect(() => {
    if (!items.length || !zipOk) { setQuote(null); return; }
    const t = setTimeout(async () => {
      const res = await fetch("/api/quote", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items, fulfillment, zip: f.zip, state: fulfillment === "SHIP" ? f.state : undefined, couponCode: f.coupon || undefined }) });
      const j = await res.json();
      if (res.ok) { setQuote(j); setError(null); } else { setQuote(null); setError(j.message ?? "We couldn't price your bag."); }
    }, 350);
    return () => clearTimeout(t);
  }, [items, fulfillment, f.zip, f.state, f.coupon, zipOk]);

  // Local options vanish outside the service area.
  useEffect(() => {
    if (quote && !quote.options.localFulfillment && fulfillment !== "SHIP") setFulfillment("SHIP");
    if (quote && !quote.options.cod && method === "COD") setMethod(fallbackMethod);
  }, [quote, fulfillment, method, fallbackMethod]);

  const payload = useCallback(() => ({
    items, fulfillment, zip: f.zip, couponCode: f.coupon || undefined, paymentMethod: method,
    contact: { name: f.name, email: f.email, phone: f.phone || undefined },
    address: fulfillment === "LOCAL_PICKUP" ? undefined : { line1: f.line1, line2: f.line2 || undefined, city: f.city, state: f.state },
    turnstileToken: captcha.current.token ?? undefined,
  }), [items, fulfillment, f, method]);

  async function placeOrder(m: Method) {
    const res = await fetch("/api/orders", {
      method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": newKey() },
      body: JSON.stringify({ ...payload(), paymentMethod: m }),
    });
    const j = await res.json();
    if (turnstileSiteKey) { window.turnstile?.reset(captcha.current.id); captcha.current.token = null; } // tokens are single-use
    if (!res.ok) throw new Error(j.message ?? "Something went wrong. Please try again.");
    orderToken.current = j.orderToken;
    return j as { orderToken: string; payment: { kind: string; paypalOrderId?: string; url?: string } };
  }

  // PayPal / Venmo via SDK v6.
  const onSdkLoaded = useCallback(async () => {
    if (!window.paypal || !paypal) return;
    sdk.current = await window.paypal.createInstance({ clientId: paypal.clientId, components: ["paypal-payments", "venmo-payments"], pageType: "checkout" });
    const m = await sdk.current.findEligibleMethods({ currencyCode: "USD" });
    setEligible({ paypal: m.isEligible("paypal"), venmo: m.isEligible("venmo") });
  }, [paypal]);

  function startWallet(kind: "PAYPAL" | "VENMO") {
    if (!sdk.current) return;
    setError(null);
    const callbacks: PPCallbacks = {
      onApprove: async ({ orderId }) => {
        setBusy(true);
        const res = await fetch(`/api/orders/${orderToken.current}/capture`, {
          method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": newKey() }, body: JSON.stringify({ paypalOrderId: orderId }),
        });
        const j = await res.json();
        setBusy(false);
        if (res.ok) { cart.clear(); router.push(`/orders/${orderToken.current}`); }
        else setError(j.error === "instrument_declined" ? "That funding source was declined — please try another." : "Payment didn't complete. You have not been charged.");
      },
      onCancel: () => setError("Payment cancelled — your bag is still here."),
      onError: () => setError("PayPal had a problem. Please try again or choose another method."),
    };
    const session = kind === "PAYPAL" ? sdk.current.createPayPalOneTimePaymentSession(callbacks) : sdk.current.createVenmoOneTimePaymentSession(callbacks);
    // Do NOT await createOrder before start(): keeps the click's transient activation for the popup.
    const orderPromise = placeOrder(kind).then((o) => ({ orderId: o.payment.paypalOrderId! }));
    orderPromise.catch((e: Error) => setError(e.message));
    session.start({ presentationMode: "auto" }, orderPromise).catch(() => {});
  }

  async function submitOffline(e: React.FormEvent) {
    e.preventDefault();
    if (method === "PAYPAL" || method === "VENMO") return startWallet(method);
    setBusy(true); setError(null);
    try {
      const o = await placeOrder(method);
      cart.clear();
      if (o.payment.kind === "redirect" && o.payment.url) window.location.assign(o.payment.url);
      else router.push(`/orders/${o.orderToken}`);
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }

  const onTurnstileLoaded = () => {
    if (turnstileSiteKey && captchaEl.current && window.turnstile) {
      captcha.current.id = window.turnstile.render(captchaEl.current, { sitekey: turnstileSiteKey, callback: (t) => (captcha.current.token = t), "expired-callback": () => (captcha.current.token = null) });
    }
  };

  if (!items.length) return <div className="container-pid py-20"><h1 className="text-3xl">Your bag is empty</h1><a href="/" className="btn btn-gold mt-6">Browse the shop</a></div>;

  const methods: { id: Method; label: string; hint: string; show: boolean }[] = [
    { id: "PAYPAL", label: "PayPal", hint: "Pay with your PayPal balance, bank or card on PayPal's secure page.", show: !!paypal && (eligible.paypal || !sdk.current) },
    { id: "VENMO", label: "Venmo", hint: "Approve in the Venmo app.", show: !!paypal && eligible.venmo },
    { id: "CASHAPP", label: "Cash App", hint: cashAppMode === "manual" ? `Send to ${brand.payments.cashApp.cashtag} with your order code. We hold items ${brand.payments.cashApp.manualHoldHours} hours.` : "Scan or tap to pay with Cash App Pay.", show: cashAppMode !== "off" },
    { id: "COD", label: "Pay in person (local)", hint: `Cash at pickup/delivery in ${brand.contact.serviceArea}. Orders up to ${usd(brand.fulfillment.cod.maxOrderCents)}; email code required.`, show: !!quote?.options.cod },
  ];

  return (
    <div className="container-pid py-12">
      {paypal && <Script src={paypal.sdkUrl} nonce={nonce} strategy="afterInteractive" onLoad={onSdkLoaded} />}
      {turnstileSiteKey && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" nonce={nonce} strategy="afterInteractive" onLoad={onTurnstileLoaded} />}
      <h1 className="text-4xl">Checkout</h1>
      <hr className="gold-rule my-5" />
      <form onSubmit={submitOffline} className="grid gap-10 lg:grid-cols-[1fr_380px]" noValidate>
        <div className="space-y-10">
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="eyebrow mb-3">Contact</legend>
            <Field label="Full name" value={f.name} onChange={set("name")} autoComplete="name" required />
            <Field label="Email" type="email" value={f.email} onChange={set("email")} autoComplete="email" required />
            <Field label={method === "COD" ? "Mobile phone (required)" : "Mobile phone (optional)"} type="tel" value={f.phone} onChange={set("phone")} autoComplete="tel" required={method === "COD"} />
            <Field label="ZIP code" value={f.zip} onChange={set("zip")} autoComplete="postal-code" inputMode="numeric" maxLength={5} required />
          </fieldset>

          <fieldset>
            <legend className="eyebrow mb-3">Delivery</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              <Choice name="fulfillment" checked={fulfillment === "SHIP"} onChange={() => setFulfillment("SHIP")} label="Ship to me" hint={`${usd(brand.fulfillment.shipping.flatRateCents)} · free over ${usd(brand.fulfillment.shipping.freeOverCents ?? 0)}`} />
              <Choice name="fulfillment" checked={fulfillment === "LOCAL_PICKUP"} disabled={!quote?.options.localFulfillment} onChange={() => setFulfillment("LOCAL_PICKUP")} label="Local pickup" hint="Free · Wilmington studio" />
              <Choice name="fulfillment" checked={fulfillment === "LOCAL_DELIVERY"} disabled={!quote?.options.localFulfillment} onChange={() => setFulfillment("LOCAL_DELIVERY")} label="Local delivery" hint={`${usd(brand.fulfillment.localDelivery.feeCents)} · coastal NC`} />
            </div>
            {zipOk && quote && !quote.options.localFulfillment && <p className="mt-2 text-sm text-ink-muted">Pickup and local delivery are available in our Wilmington & Coastal NC service area.</p>}
            {fulfillment !== "LOCAL_PICKUP" && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Street address" value={f.line1} onChange={set("line1")} autoComplete="address-line1" required />
                <Field label="Apt / suite (optional)" value={f.line2} onChange={set("line2")} autoComplete="address-line2" />
                <Field label="City" value={f.city} onChange={set("city")} autoComplete="address-level2" required />
                <Field label="State" value={f.state} onChange={set("state")} autoComplete="address-level1" maxLength={2} required />
              </div>
            )}
          </fieldset>

          <fieldset>
            <legend className="eyebrow mb-3">Payment</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {methods.filter((m) => m.show).map((m) => (
                <Choice key={m.id} name="method" checked={method === m.id} onChange={() => setMethod(m.id)} label={m.label} hint={m.hint} />
              ))}
            </div>
            <p className="mt-3 text-xs text-ink-muted">We never see or store card numbers. Payments are handled by {paypal ? "PayPal, Venmo and Cash App" : "Cash App"}.</p>
          </fieldset>
          <div ref={captchaEl} />
        </div>

        <aside className="h-fit rounded-md bg-white p-6 shadow-md lg:sticky lg:top-28">
          <h2 className="text-2xl">Order summary</h2>
          <Field label="Promo code" value={f.coupon} onChange={set("coupon")} />
          <dl className="mt-4 space-y-2 text-sm">
            <Row k="Subtotal" v={quote ? usd(quote.subtotalCents) : "—"} />
            {quote && quote.discountCents > 0 && <Row k="Promo" v={`−${usd(quote.discountCents)}`} />}
            <Row k="Shipping" v={quote ? (quote.shippingCents ? usd(quote.shippingCents) : "Free") : "—"} />
            <Row k={quote ? `NC sales tax (${(quote.taxRateBps / 100).toFixed(2)}%)` : "Tax"} v={quote ? usd(quote.taxCents) : "—"} />
            <div className="border-t-2 border-gold pt-2"><Row k="Total" v={quote ? usd(quote.totalCents) : "Enter ZIP"} strong /></div>
          </dl>
          <button type="submit" className="btn btn-gold mt-6 w-full" disabled={!quote || busy}>
            {busy ? "Working…" : method === "PAYPAL" ? "Pay with PayPal" : method === "VENMO" ? "Pay with Venmo" : method === "CASHAPP" ? "Continue to Cash App" : "Place order — pay in person"}
          </button>
          <p role="alert" aria-live="assertive" className="mt-3 text-sm text-danger">{error}</p>
        </aside>
      </form>
    </div>
  );
}

function Field({ label, ...p }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-bold">{label}</span>
      <input {...p} className="w-full rounded-sm border-2 border-cream-dark bg-white px-3 py-2 text-base focus:border-navy" />
    </label>
  );
}
function Choice({ label, hint, ...p }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint: string }) {
  return (
    <label className={`block cursor-pointer rounded-md border-2 p-4 ${p.checked ? "border-navy bg-white" : "border-cream-dark bg-white"} ${p.disabled ? "cursor-not-allowed opacity-50" : ""}`}>
      <input type="radio" className="sr-only" {...p} />
      <span className="block font-bold text-navy">{label}</span>
      <span className="block text-xs text-ink-muted">{hint}</span>
    </label>
  );
}
const Row = ({ k, v, strong }: { k: string; v: string; strong?: boolean }) => (
  <div className={`flex justify-between ${strong ? "text-lg font-bold text-navy" : ""}`}><dt>{k}</dt><dd>{v}</dd></div>
);
