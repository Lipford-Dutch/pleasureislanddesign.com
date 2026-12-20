import { headers } from "next/headers";
import type { Metadata } from "next";
import { env } from "@/lib/env";
import { paypalClientId, paypalSdkUrl } from "@/lib/payments/paypal";
import { CheckoutClient } from "./CheckoutClient";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const nonce = (await headers()).get("x-nonce") ?? "";
  return (
    <CheckoutClient
      nonce={nonce}
      paypal={{ clientId: paypalClientId(), sdkUrl: paypalSdkUrl() }}
      turnstileSiteKey={env().TURNSTILE_SITE_KEY ?? null}
      cashAppMode={env().CASHAPP_MODE}
    />
  );
}
