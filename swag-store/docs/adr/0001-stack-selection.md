# ADR 0001 — Stack selection for the Pleasure Island Design Swag Shop

- **Status:** Accepted
- **Date:** 2026-12-20
- **Deciders:** Pleasure Island Design LLC (owner), engineering

## Context

We need a self-hosted, 100% open-source storefront for 10–100 SKUs of branded swag (hats, polos, koozies, tumblers, stickers, aprons). It must:

- look like part of www.pleasureislanddesign.com,
- re-skin from two files,
- support PayPal, Venmo, Cash App (automated and manual `$Cashtag`), and ZIP-fenced cash on delivery or local pickup,
- stay inside PCI-DSS SAQ-A and meet OWASP ASVS Level 2,
- be cheap and simple for a one- or two-person studio to operate.

## Options considered

| | **A. Medusa v2 + Next.js storefront** | **B. Lean Next.js + PostgreSQL + Prisma (chosen)** |
|---|---|---|
| License | MIT | MIT/Apache (all deps) |
| Moving parts | Medusa server, admin, storefront, Postgres, Redis, worker | One Next.js app + Postgres |
| Containers in prod | 5–6 | 3 long-running (web, db, nginx) + small sidecars (jobs, certbot, backup) |
| Manual Cash App / COD-OTP states | Custom payment-provider modules, plus workflow overrides | First-class states in our own state machine |
| Admin UX | Powerful but generic; brand-skinning the admin is hard | Purpose-built: only the 6 screens we need |
| Security surface | Large (generic API, many routes, plugin ecosystem) | Small, auditable (~25 routes) |
| Upgrade burden | Medusa major releases, module API churn | Next.js + Prisma only |
| Fit for 10–100 SKUs | Over-provisioned | Right-sized |

## Decision

**Option B.** Next.js 15 (App Router, TypeScript, standalone output), PostgreSQL 16, Prisma ORM, Tailwind CSS bound to `brand-tokens.css`, Zod for all input. Everything ships in Docker Compose behind Nginx (TLS 1.3) with certbot for Let's Encrypt.

Why:

1. Our hardest requirements are bespoke states, not catalog depth: `AWAITING_MANUAL_PAYMENT` with an inventory TTL, `COD_UNVERIFIED` gated by a 6-digit code, and ZIP geofencing. A small state machine we own beats bending a general engine.
2. A smaller attack surface makes ASVS L2 achievable and reviewable by one person.
3. Ops cost: one app container plus Postgres runs on a $6–12/mo VPS or a home-lab box.
4. White-labeling only needs `brand.config.ts` + `brand-tokens.css`; there's no second admin theme to maintain.

## Consequences

- We own catalog, inventory and order code (~2k LOC). Mitigation: tight scope, tests on pricing, tax, the state machine and webhooks.
- If the catalog grows past ~1,000 SKUs or needs multi-warehouse or multi-currency, revisit Medusa. The `PaymentProvider` interface and Prisma schema map cleanly onto Medusa's payment-module and product models.

## System diagram (structured)

| # | Component | Runs in | Talks to | Trust boundary |
|---|---|---|---|---|
| 1 | Buyer browser | Internet | Nginx (HTTPS 443) | Untrusted |
| 2 | **Nginx 1.27** reverse proxy + certbot | `proxy` + `certbot` containers | `web:3000` | TLS 1.3 termination, HSTS, ACME certs, rate limits |
| 3 | **Next.js app** (storefront + `/api` + `/admin`) | `web` container, non-root, read-only FS | Postgres, PayPal API, Square API, SMTP | Only place secrets exist |
| 4 | **PostgreSQL 16** | `db` container, internal network only | — | Not exposed to host or Internet |
| 5 | Backup sidecar | `backup` container | Postgres, then off-site (restic/S3) | Encrypted with `age` before leaving host |
| 6 | PayPal (Orders v2, Webhooks) | SaaS | → `/api/webhooks/paypal` | Signature-verified |
| 7 | Square (Cash App Pay, Webhooks) | SaaS | → `/api/webhooks/square` | HMAC-SHA256 verified |
| 8 | SMTP / Resend / Postmark | SaaS | ← app | Outbound only |

**Request flow (PayPal/Venmo):** browser sends variant IDs + quantities → `POST /api/orders` → server prices everything in a DB transaction, reserves stock, creates the PayPal order → browser approves in the PayPal/Venmo popup → `POST /api/orders/:id/capture` → server captures, verifies the amount, marks `PAID` → webhook later confirms or reverses.

## Integration with www.pleasureislanddesign.com

| Concern | How |
|---|---|
| Hosting | `shop.pleasureislanddesign.com` (CNAME → VPS). Optional `/shop` path: the main site's `shop/index.html` becomes a redirect. |
| Look and feel | `brand-tokens.css` copies the main site's `:root` tokens verbatim; same Playfair Display/Lato, header lockup and navy header. |
| Navigation | Header mirrors main-site nav (`brand.nav`) plus a persistent "← Back to Main Site" link. |
| Footer | Standard contact block from `brand.contact`. |
| Cross-sell | "Request a Free Consultation" → `https://www.pleasureislanddesign.com/?utm_source=swag_shop&utm_medium=web&utm_campaign=storefront#contact` in footer and order confirmation. |
| Retired | `storefront-beta/` (Stripe-only prototype) is superseded; Stripe returns as a Phase 2 `PaymentProvider`. |
