# Swag store: instructions for AI coding agents

Read this first, then [docs/handoff/HANDOFF.md](docs/handoff/HANDOFF.md) for current state. `CLAUDE.md` points here.

## Hard rules
- **Never commit secrets.** Use env vars or Docker secrets. No raw card data, ever (PCI SAQ-A).
- **Ask the owner before** any DNS change, anything that costs money, merging to `main`, or publishing a draft product. Merging to `main` auto-deploys the marketing site.
- **This repository is public.** No server addresses, key paths, admin emails or customer data in code or docs.
- **The production VPS is shared** with another live site. Add files; never edit an existing vhost. Check `nginx -t`'s own exit code before a reload (not through a pipe), and confirm the other site still returns 200.
- **Never alter the logo.** No recoloring, retyping or stretching. Full lockup is 200 px or wider; below that use the badge, 32 px or larger.
- **Every AI or mockup image carries an "Illustration" label**, burned in and in markup (`ProductImage.kind`).
- Banned copy: "cheap", "budget", "bargain", unverified claims (counts, star ratings, "#1"), discontinued services. Tests and CI enforce this.

## Where things are
| Change | File |
|---|---|
| Colors, type, buttons | `apps/web/src/styles/brand-tokens.css` |
| Name, contact, nav, payments, ZIPs, tax, shipping | `apps/web/config/brand.config.ts` |
| Products | `apps/web/prisma/catalog.ts` (seed logic in `seed.ts`) |
| Settings and secrets | `.env` (template: `.env.example`, validation: `src/lib/env.ts`) |
| Payment methods | `src/lib/payments/` (`PaymentProvider` adapters, `registry.ts`) |
| Order states and stock effects | `src/lib/order-state.ts`, `src/lib/orders.ts` |

## Verify before you say it works
```bash
cd apps/web && npm run typecheck && npm test && npm audit --omit=dev --audit-level=high
BASE=<url> ./scripts/smoke-test.sh      # from swag-store/; places real orders in that database
```

## Traps that have already cost time
- A caught error inside a Postgres transaction still aborts it. Use `createMany({ skipDuplicates })`, not `.catch()`.
- The Prisma model is `variant`, not `productVariant`. Health routes are `/api/healthz` and `/api/readyz`.
- `APP_URL` must match the browser origin exactly, port included, or every order returns `bad_origin`.
- All pages must stay dynamically rendered; the CSP nonce depends on it.
- The app's database role cannot delete orders. That is deliberate; cancel them instead.
- Compose interpolates disabled services too, so `SHOP_HOST` and `BACKUP_AGE_RECIPIENT` need a value even when unused.
- `docker compose` published ports bypass `ufw`.
- The repo root ignores `*.sql`; `swag-store/.gitignore` re-includes migrations.
- Host nginx is 1.24: use `listen 443 ssl http2;`, not `http2 on;`.
