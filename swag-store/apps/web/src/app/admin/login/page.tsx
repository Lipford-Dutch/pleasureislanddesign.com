import { headers } from "next/headers";
import type { Metadata } from "next";
import { env } from "@/lib/env";
import { LoginClient } from "./LoginClient";

export const metadata: Metadata = { title: "Staff sign-in", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLogin() {
  const nonce = (await headers()).get("x-nonce") ?? "";
  return <LoginClient nonce={nonce} turnstileSiteKey={env().TURNSTILE_SITE_KEY ?? null} />;
}
