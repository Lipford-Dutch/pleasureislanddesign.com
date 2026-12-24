# Phased implementation plan

## Phase 0 — Scaffold (done in this repository)
| Area | Status |
|---|---|
| ADR, brand tokens, `brand.config.ts`, Prisma schema + initial migration | ✅ |
| 16 product images cleaned to a consistent cream studio look (WebP/AVIF/JPG × 3 sizes) | ✅ |
| Storefront: home/collections, product page with color-switching gallery, bag, guest checkout, order status page | ✅ |
| Payments: PayPal + Venmo (SDK v6, Orders v2), Cash App manual + Square automated, COD with email code | ✅ (sandbox credentials needed) |
| Admin: MFA login, order queue + Confirm Payment Received, inventory, promo codes, QR generator, CSV export | ✅ |
| Docker Compose, Nginx TLS 1.3, encrypted backups, CI with Trivy | ✅ |
| Verified locally | typecheck, 11 unit tests, production `next build`, full-stack smoke test (see README) |

## Phase 1 — MVP launch (≈1–2 weeks of owner/operator time)
1. **Accounts:** PayPal Business with Venmo enabled; your real Cash App `$Cashtag`; a Cloudflare Turnstile site; an SMTP provider (Postmark or Resend) with SPF/DKIM/DMARC.
2. **Catalog truth:** set real prices and stock. Photograph any missing colors. Replace the long-sleeve logo **mockups** with photos of real embroidered shirts once they exist, and change their `kind` from `mockup` to `photo`.
3. **Sandbox rehearsal:** run one order per method end to end (PayPal, Venmo on a phone, Cash App manual, COD pickup), including a refund and a cancelled hold.
4. **Deploy:** a small VPS (2 vCPU / 2 GB RAM), DNS `shop.` A record, follow `docs/DEPLOY.md`.
5. **Main site:** set the "The Swag Shop" nav item to `https://shop.pleasureislanddesign.com/`. Retire `storefront-beta/`, or make it redirect.
6. **Go-live gate:** every ☐ in `docs/SECURITY_CHECKLIST.md` is ticked.

## Phase 2 — Growth
| Item | Notes |
|---|---|
| **Stripe** (cards, Apple Pay, Google Pay) | Add `src/lib/payments/stripe.ts` implementing `PaymentProvider` (Payment Element, so scope stays SAQ-A). Register it in `registry.ts`, add `STRIPE` to the `PaymentMethod` enum and CSP. No checkout rewrite needed. |
| **Shipping labels** | EasyPost/Shippo adapter. A "Buy label" button on PACKING orders fills in the tracking number automatically. |
| **Print-on-demand** | Printful/Printify for apparel colors you don't stock. Fulfillment adapter keyed by variant. |
| **OIDC SSO for staff** | Google Workspace via `oidcSubject`. Keep TOTP for break-glass. |
| **SMS for COD codes** | Twilio adapter behind the existing `issueCode` channel switch. |
| **Analytics** | Self-hosted Plausible/Umami; the CSP needs one more origin. |

## Phase 3 — Nice to have
- Gift cards, team/bulk order form (crews ordering 20 polos), low-stock email digest, Prometheus + Grafana dashboard on `/api/metrics`.
