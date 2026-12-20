# Security checklist — OWASP ASVS L2 · PCI DSS SAQ-A

✅ = implemented and exercised in the local smoke test · 🔧 = implemented, verify in your environment · ☐ = operator action before go-live

## Payments & PCI scope (SAQ-A)
- ✅ No card data ever touches our servers. PayPal/Venmo run in PayPal's SDK v6 UI; Cash App Pay runs on Square's hosted page; COD and manual `$Cashtag` move no card data at all.
- ✅ The client sends only `variantId` + `quantity`. Price, discount, tax, shipping and total are computed server-side in a serializable transaction (`src/lib/orders.ts`). Unknown fields such as `priceCents` are stripped by Zod.
- ✅ Capture verifies the amount and currency returned by PayPal against the stored order total before marking PAID (`settlePaid`).
- ✅ Manual Cash App confirmation requires `receivedCents` to equal the order total exactly, plus STAFF role, CSRF token and an audit entry.
- ✅ Inventory: atomic conditional `UPDATE … WHERE stockOnHand - stockReserved >= qty`. Oversell returns 409.
- ✅ Holds expire (manual Cash App 24 h, COD 1 h, wallets 2 h). The `jobs` container releases them every 5 minutes.
- ✅ Idempotency-Key on order creation: replay returns the cached response, a different body returns 422, a concurrent request returns 409, and stale-lock takeover is compare-and-set.
- 🔧 Webhooks:
  - PayPal is verified via `verify-webhook-signature`, with a 5-minute freshness window and a cert-URL host check.
  - Square is verified by HMAC-SHA256 over URL + raw body, compared in constant time, with a 10-minute freshness window.
  - Both are deduplicated by event ID (`WebhookEvent` PK).
  - Test with the PayPal and Square sandbox webhook simulators.
- ✅ COD:
  - ZIP allowlist, $150 cap, and at most 2 open COD orders per contact.
  - 6-digit code is Argon2id-hashed, with a 15-minute TTL and a 5-attempt limit.
  - Per-IP and per-email rate limits on send and verify.

## Authentication & sessions (ASVS V2, V3)
- ✅ Argon2id (m=19 MiB, t=2, p=1). Unknown emails are hashed against a dummy so timing is equal. Lockout after 10 failures for 30 minutes.
- ✅ TOTP MFA is mandatory. Enrollment happens on first sign-in, and the secret is stored AES-256-GCM encrypted. Before MFA passes, the session can reach no admin route.
- ✅ Cookie `__Host-pid_admin` is HttpOnly, Secure and SameSite=Lax, with an 8-hour lifetime. The DB stores only `sha256(token)`, and the session ID rotates after MFA.
- ✅ CSRF: synchronizer token `HMAC(session.csrfSecret, sessionId)` in the `x-csrf-token` header, plus an Origin check. A missing token returns 403.
- ✅ Roles OWNER / STAFF / VIEWER. Price changes, coupons and refunds are OWNER-only.
- ☐ Create the first OWNER with `scripts/create-admin.ts` (password via env var, ≥14 chars), then sign in and enroll MFA immediately.
- ☐ Phase 2: OIDC SSO (the `oidcSubject` column is already in place).

## Input, output & abuse (ASVS V5, V11)
- ✅ Every API body goes through Zod, with a 32 KB body cap, a JSON content-type check and an Origin check on browser-initiated POSTs.
- ✅ Postgres sliding-window rate limits (checkout, capture, COD send/verify, login, webhooks), plus Nginx `limit_req` at the edge.
- ✅ Cloudflare Turnstile on checkout and admin login. The secret is required when `NODE_ENV=production` (boot fails without it).
- ✅ CSV export guards against formula injection (`=`, `+`, `-` and `@` are prefixed).
- ✅ The QR generator only encodes https URLs on `pleasureislanddesign.com` hosts, so it can't be used to make phishing QR codes.

## Transport & headers (ASVS V9, V14)
- 🔧 TLS 1.3 only, HSTS (2 years, preload), OCSP stapling, `ssl_reject_handshake` for unknown hosts.
- ✅ CSP nonce on every request with `'strict-dynamic'`, allowing only PayPal, Venmo and Turnstile origins. The admin CSP drops PayPal. `frame-ancestors 'none'`, `base-uri 'none'`, `object-src 'none'`.
- ✅ `nosniff`, `strict-origin-when-cross-origin` referrer policy, X-Frame-Options DENY, Permissions-Policy, COOP `same-origin-allow-popups` (required for wallet popups).
- ✅ Admin responses are `no-store` and `noindex`.
- ✅ Nginx overwrites `X-Forwarded-For` (no spoofing) and the app trusts exactly one hop.

## Data & infrastructure
- ✅ Two DB roles: `pid_owner` runs migrations; the app connects as `pid_app` with DML only.
  - The app role cannot DROP, cannot DELETE orders or payments, and cannot UPDATE or DELETE `AuditLog`.
  - A trigger blocks AuditLog changes even for the owner.
- ✅ DB sits on an `internal: true` network with no internet egress and no published port.
- ✅ Containers:
  - Non-root, `read_only` root filesystem, `cap_drop: ALL`, `no-new-privileges`, tmpfs for scratch.
  - Memory limit on web; log rotation.
- ✅ Secrets come from `.env` only, which is git-ignored and docker-ignored. The app validates env at boot and fails closed.
- ✅ Logs are JSON with PII scrubbing (emails, phones, card-like numbers). IPs and emails are pseudonymized with an HMAC pepper.
- ✅ Order tokens are 256-bit random (customer order pages). Admin IDs are never exposed to customers.
- 🔧 Backups: daily `pg_dump | age` (public key), 14-day retention, never written to disk in plaintext.
- ☐ Copy `backups/` off-server (rclone/B2/S3), and do a test restore every quarter.
- ✅ CI runs typecheck, unit tests, `npm audit --omit=dev --audit-level=high`, a Trivy image scan, a Trivy config scan and a Trivy secret scan.

## Before go-live (operator)
- ☐ Live PayPal app, with the webhook pointed at `/api/webhooks/paypal`. Confirm Venmo eligibility on a US phone.
- ☐ Replace the placeholder `$PleasureIslandDesign` cashtag in `config/brand.config.ts` with the real one.
- ☐ Real prices and stock in the admin (the seed values are placeholders).
- ☐ Confirm NC sales-tax treatment (rates by ZIP, shipping taxable) with your CPA.
- ☐ SMTP configured with SPF, DKIM and DMARC on the sending domain.
- ☐ Turnstile site and secret keys for `shop.pleasureislanddesign.com`.
- ☐ Server: SSH key-only login, ufw allowing 22/80/443 only, unattended-upgrades.
