# Pleasure Island Design — Swag Shop

A self-hosted, open-source storefront for Pleasure Island Design LLC branded apparel and gear. It is styled to match www.pleasureislanddesign.com and white-labels from two files.

**Stack:** Next.js 15 · PostgreSQL 16 · Prisma 6 · Tailwind 3 · Nginx · Docker Compose ([ADR 0001](docs/adr/0001-stack-selection.md))
**Payments:** PayPal, Venmo, Cash App (manual `$Cashtag` QR or Square Cash App Pay), cash on delivery / local pickup. A provider adapter is ready for Stripe in Phase 2.

**Docs:** [User guide](docs/USER_GUIDE.md) · [Deploy](docs/DEPLOY.md) · [Handoff](docs/handoff/HANDOFF.md) · [Runbook](docs/handoff/RUNBOOK.md) · [Agent rules](AGENTS.md)

## Repository layout
```
.
├── docker-compose.yml          # db, migrate, web, jobs, nginx, certbot, backup (+ tools profile)
├── .env.example                # every setting, with secret-generation commands
├── apps/web/                   # the Next.js app
│   ├── config/brand.config.ts  # ← white-label #2: name, contact, nav, payments, ZIPs, tax, guardrails
│   ├── src/styles/brand-tokens.css  # ← white-label #1: colors, type, radii, buttons
│   ├── prisma/                 # schema, migrations, post-migrate hardening SQL, seed, catalog.ts (products)
│   ├── public/products/        # processed product photos (WebP/AVIF/JPG, 600/1200/2000)
│   ├── public/brand, fonts/    # official logo files; self-hosted Playfair Display + Lato (OFL)
│   ├── scripts/create-admin.ts
│   └── src/
│       ├── app/                # storefront pages, /admin, /api (orders, webhooks, admin, health)
│       ├── components/         # header/footer mirroring the main site, product UI, cart store
│       ├── lib/payments/       # PaymentProvider interface + paypal, cashapp, cod, registry, settle
│       ├── lib/                # pricing, order state machine, idempotency, rate limits, auth, email, logger
│       ├── middleware.ts       # per-request CSP nonce
│       └── jobs/               # release expired inventory holds
├── infra/nginx, infra/db, infra/backup
├── scripts/enhance-photos.py   # photo pipeline (rembg cutout → cream studio backdrop → WebP/AVIF)
└── docs/                       # ADR, SECURITY_CHECKLIST, IMPLEMENTATION_PLAN, DEPLOY
```

## Develop locally
```bash
cd apps/web && npm install
docker run -d --name pid-pg -e POSTGRES_PASSWORD=dev -p 5432:5432 postgres:16-alpine
export DATABASE_URL=postgresql://postgres:dev@localhost:5432/postgres   # plus the other .env.example values
npx prisma migrate deploy && npm run db:seed && npm run dev
npm run typecheck && npm test
```
Deploy steps are in [docs/DEPLOY.md](docs/DEPLOY.md).

## Order lifecycle
`AWAITING_PAYMENT` (PayPal/Venmo/Cash App Pay) · `AWAITING_MANUAL_PAYMENT` ($Cashtag, 24 h hold) · `COD_UNVERIFIED` → `COD_CONFIRMED` (email code)
→ `PAID` → `PACKING` → `READY_FOR_PICKUP` / `SHIPPED` → `COMPLETED`, or `CANCELLED` / `REFUNDED`.
Stock is *reserved* at order creation, *committed* at PAID / COD_CONFIRMED, and *released* when a hold expires or an unpaid order is cancelled.

## Product photos
`scripts/enhance-photos.py` (Python 3, Pillow, rembg, scipy) cuts each item out, white-balances from the original background, places it on the brand cream (#F9F6F1) with a soft navy-tinted contact shadow, and exports 2000/1200/600 px WebP + AVIF + JPG. `scripts/photo-manifest.json` records crop fill, rotation and logo placement for every image. Raw phone originals are not committed (they can carry GPS EXIF).

The long-sleeve polos carry the official logo as a **placement mockup**. Each image is burned in with "Illustration · logo placement mockup" and is shown with the same caption on the site, as the Brand Kit requires. Swap in real photos once embroidered stock exists.

New products use AI illustrations (3D renders carrying the official logo file) until real samples exist. Rebuild them with `scripts/illustrations/render.sh`; replace them as described in the [user guide](docs/USER_GUIDE.md#replacing-an-illustration-with-a-real-photo).

## License
Apache-2.0, matching the main site. Fonts: SIL Open Font License (`public/fonts/`).
