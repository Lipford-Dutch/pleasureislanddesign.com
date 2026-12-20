/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,
  images: { formats: ["image/avif", "image/webp"], unoptimized: true }, // assets are pre-optimized by scripts/enhance-photos.py
  experimental: { serverActions: { bodySizeLimit: "100kb" } },
  // Security headers that do NOT need a per-request nonce. CSP is set in middleware.ts.
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self \"https://www.paypal.com\" \"https://www.sandbox.paypal.com\")" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" }, // PayPal/Venmo popups
      ],
    }];
  },
};
export default nextConfig;
