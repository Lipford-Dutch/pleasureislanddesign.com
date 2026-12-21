import { headers } from "next/headers";
import type { Metadata } from "next";
import { env } from "@/lib/env";
import { paypalClientId, paypalSdkUrl } from "@/lib/payments/paypal";
import { CheckoutClient } from "./CheckoutClient";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const nonce = (await headers()).get("x-nonce") ?? "";
  const clientId = env().PAYPAL_MODE === "on" ? paypalClientId() : null;
  return (
    <CheckoutClient
      nonce={nonce}
      paypal={clientId ? { clientId, sdkUrl: paypalSdkUrl() } : null}
      turnstileSiteKey={env().TURNSTILE_SITE_KEY ?? null}
      cashAppMode={env().CASHAPP_MODE}
    />
  );
}
