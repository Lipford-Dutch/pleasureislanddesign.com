import { NextResponse, type NextRequest } from "next/server";

/**
 * Per-request CSP nonce. Next.js reads `x-nonce` and stamps it on its own inline
 * scripts; our <Script> tags pass it explicitly. 'strict-dynamic' lets the nonced
 * PayPal SDK loader pull its sub-resources without wildcarding script hosts.
 * Admin pages get a tighter policy with no third-party script origins at all.
 */
const PAYPAL = ["https://www.paypal.com", "https://www.sandbox.paypal.com", "https://*.paypal.com", "https://*.paypalobjects.com", "https://*.venmo.com"];
const TURNSTILE = "https://challenges.cloudflare.com";

function csp(nonce: string, admin: boolean, https: boolean): string {
  const third = admin ? [TURNSTILE] : [...PAYPAL, TURNSTILE];
  return [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${third.join(" ")}`,
    `style-src 'self' 'unsafe-inline'`, // PayPal/Turnstile inject inline styles; no script risk
    `img-src 'self' data: blob: ${admin ? "" : "https://*.paypal.com https://*.paypalobjects.com"}`.trim(),
    `font-src 'self'`,
    `connect-src 'self' ${admin ? TURNSTILE : [...PAYPAL, TURNSTILE].join(" ")}`,
    `frame-src ${third.join(" ")}`,
    `frame-ancestors 'none'`,
    `form-action 'self'`,
    `base-uri 'none'`,
    `object-src 'none'`,
    // Only over TLS: on the plain-HTTP lab pilot it makes browsers fetch CSS and images over https and fail.
    ...(https ? [`upgrade-insecure-requests`] : []),
  ].join("; ");
}

export function middleware(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const admin = req.nextUrl.pathname.startsWith("/admin");
  const https = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https" || req.nextUrl.protocol === "https:";
  const policy = csp(nonce, admin, https);
  const reqHeaders = new Headers(req.headers);
  reqHeaders.set("x-nonce", nonce);
  reqHeaders.set("Content-Security-Policy", policy);
  const res = NextResponse.next({ request: { headers: reqHeaders } });
  res.headers.set("Content-Security-Policy", policy);
  if (admin) {
    res.headers.set("Cache-Control", "no-store");
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return res;
}

export const config = {
  // Pages only — APIs return JSON, static assets are immutable. Product *images* live in /products/ too,
  // so skip that folder by file extension: excluding the whole prefix would leave product pages without a CSP.
  matcher: [{ source: "/((?!api|_next/static|_next/image|products/.*\\.(?:avif|webp|jpg)$|brand/|fonts/|favicon.ico).*)", missing: [{ type: "header", key: "next-router-prefetch" }] }],
};
