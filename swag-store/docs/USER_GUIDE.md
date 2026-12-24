# The Swag Shop: user guide

For the owner and anyone running the shop. It covers day-to-day use, the design, every setting you can change, and where things live in the repository. No coding is needed for Part 1.

**Shop:** https://shop.pleasureislanddesign.com · **Admin:** https://shop.pleasureislanddesign.com/admin/login

---

## Part 1. Running the shop

### Signing in
1. Open the admin address above and enter your email and passphrase.
2. The first time, scan the QR code with an authenticator app (Google Authenticator, 1Password, Authy).
3. After that, each sign-in asks for the app's 6-digit code.

Accounts are created from the server; see [Creating an admin account](#creating-an-admin-account). There are three roles:

| Role | Can do |
|---|---|
| OWNER | Everything, including prices, publishing, refunds and promo codes |
| STAFF | Orders, payment confirmation, stock, QR codes, CSV export |
| VIEWER | Look only |

### Orders
| Status | Meaning | What you do |
|---|---|---|
| Awaiting manual payment | Buyer chose Cash App; stock is held for 24 hours | Find the payment in Cash App by its reference (like PID-4821), then **Confirm Payment Received** |
| COD unverified | Buyer has not entered their 6-digit code | Nothing yet |
| COD confirmed / Paid | Good to go | Pack it |
| Packing → Ready for pickup / Shipped | On its way | Move it along; the buyer is emailed when email is set up |
| Completed | Done | |
| Cancelled / Refunded | Closed | Cancelling an unpaid order returns its stock |

Orders are never deleted, by design. Cancel test orders instead. **Export CSV** gives you the last 90 days for bookkeeping.

### Products: draft, publish, hide
Open **Inventory**. Products marked *hidden* cannot be seen or bought.

- **Stock** changes are relative: `+12` when a box arrives, `-1` for a damaged item. Every change asks for a reason and is logged.
- **Price** is editable by the OWNER.
- **Publish / Hide** puts a product on the shop or takes it off. Publish warns you if it still uses AI illustrations or has nothing in stock.

### Publishing the new products
![The eight new products](product-illustrations.jpg)

Eight products are loaded as hidden drafts with placeholder prices and zero stock:

| Product | Colors | Sizes | Placeholder price |
|---|---|---|---|
| Men's Short-Sleeve Polo | Grey, Olive, Maroon | S to 3XL | $36.00 |
| Women's Short-Sleeve Polo | Grey, Olive, Maroon | XS to 2XL | $36.00 |
| Men's Tank Top | Grey, Olive, Maroon | S to 3XL | $26.00 |
| Women's Tank Top | Grey, Olive, Maroon | XS to 2XL | $26.00 |
| Fitted Painter's Cap | Grey, Olive, Maroon | S/M, L/XL | $24.00 |
| Wooden Paint Stirrers (Set of 3) | Natural Wood | Set of 3 | $6.00 |
| Painter's Booties (Pair) | White / Navy | One size | $8.00 |
| Refrigerator Magnet | Cream / Navy | One size | $5.00 |

For each one:
1. **Swap the pictures** ([how](#replacing-an-illustration-with-a-real-photo)).
2. **Set the real price and stock** in Inventory.
3. **Add fabric, care and size details** from your supplier's spec sheet in `catalog.ts`. They are left out rather than guessed.
4. Press **Publish**.

### Replacing an illustration with a real photo
Shoot in daylight against a plain light background, one item per picture, straight on.

1. Put the photos in a folder, and list them in `scripts/photo-manifest.json`. Use the **same name** as the illustration, for example `polo-mens-shortsleeve-grey`.
2. Run the photo pipeline. It cuts out the item, corrects color, adds the cream background and writes all seven web sizes:
   ```bash
   python -I scripts/enhance-photos.py scripts/photo-manifest.json apps/web/public/products apps/web/public/brand/pid-logo-v2-header.png <Lato-Bold.ttf>
   ```
3. In `apps/web/prisma/catalog.ts`, change that image's `kind` from `"ai"` to `"photo"`, and remove `draft: true` once every image is real.
4. Run `npm test`, rebuild, and re-seed (`npm run db:seed`). Re-seeding never changes live prices, stock or publish status.

Leave the logo setting out of the manifest when the real item already has the logo on it.

### Promo codes and QR codes
- **Promo codes** need an expiry (12 months at most) and terms. Off-brand words and unverified claims are refused.
- **QR codes** makes navy codes on white or cream with campaign tracking, for pleasureislanddesign.com addresses only. Print at 220 px or larger.

---

## Part 2. Design

### Colors
| Name | Hex | Used for |
|---|---|---|
| Deep Navy | `#1E3A5F` | Header, headings, focus ring on light areas |
| Navy light / dark | `#2D5080` / `#0F1E30` | Small labels and hovers / footer and button text |
| Coastal Sage | `#7DA69E` (light `#9DBFB8`, dark `#5B8078`) | Accents, secondary buttons |
| Gold | `#C4973B` (light `#D4A94E`) | Main buttons, rules |
| Cream | `#F9F6F1` (dark `#EDE8E0`) | Page background, table stripes |
| Text | `#1C1C1E`, muted `#5A5A6E` | Never pure black |

Text on gold or sage is always navy-dark, never white. Small text meets WCAG AA contrast (4.5:1).

**Type:** Playfair Display for headings, Lato for everything else, both self-hosted. Emails use Georgia and Arial.

### Logo
- The full lockup shows at 200 px or wider. On phones the header switches to the round palm-and-chair badge.
- Reversed (cream text) on navy, grey, olive and maroon. Dark text on white, cream and wood.
- Never recolor, retype, stretch or crop into the lockup.

The shop follows Brand Kit Edition 1. The repository also holds two older guides (`.github/wiki/Brand-Guidelines.md`, `docs/whitepaper/brand-guidelines.md`) with different colors and logos; they do not apply here.

### Product pictures
Square, cream background, soft shadow, in 600, 1200 and 2000 px. AI images carry an "Illustration (AI-generated)" label. The current ones are 3D renders using the real logo file; `scripts/illustrations/render.sh` rebuilds them.

---

## Part 3. Settings

### Business settings: `apps/web/config/brand.config.ts`
Rebuild after changing these.

| Setting | Now | Notes |
|---|---|---|
| `store.*`, `contact.*`, `nav` | Your details | Header, footer and emails all read from here |
| `payments.enabled` | PayPal, Venmo, Cash App, COD | Order shown at checkout |
| `payments.cashApp.cashtag` | `$PleasureIslandDesign` | **Placeholder. Set your real one before selling** |
| `payments.cashApp.manualHoldHours` | 24 | How long stock is held |
| `shipping` | $7.95, free over $75 | |
| `localDelivery` | $5.00, free over $50 | |
| `serviceZips` | 11 local ZIPs | Pickup, delivery and COD |
| `cod` | $150 limit, 15-minute code | |
| `tax` | 7.00%; Leland 28451 at 6.75% | Confirm with your CPA |
| `inventory.lowStockThreshold` | 5 | Turns stock red in admin |

### Server settings: `.env`
Lives only on the server. Restart after changing: `docker compose … up -d`.

| Setting | Purpose |
|---|---|
| `SHOP_HOST`, `APP_URL` | Public address. Must match exactly |
| `POSTGRES_PASSWORD`, `APP_DB_PASSWORD` | Database passwords |
| `APP_ENCRYPTION_KEY`, `APP_HASH_PEPPER` | Protect sign-in codes and log privacy. **Changing the first one locks admins out** |
| `PAYPAL_MODE` | `on` or `off`. Off hides PayPal and Venmo |
| `PAYPAL_ENV` + 3 PayPal keys | `sandbox` for testing, `live` for real |
| `CASHAPP_MODE` | `manual` (you confirm), `automated` (Square) or `off` |
| `SQUARE_*` | Only for automated Cash App |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Bot protection. Test keys let everyone through |
| `SMTP_URL`, `MAIL_FROM`, `ADMIN_NOTIFY_EMAIL` | Email. Without `SMTP_URL`, no email is sent |
| `METRICS_TOKEN` | Turns on `/api/metrics` for monitoring |
| `BACKUP_AGE_RECIPIENT`, `BACKUP_RETENTION_DAYS` | Encrypted backups |
| `TRUST_PROXY_HOPS` | Leave at 1 |

### Creating an admin account
On the server, in the shop's folder. Pick a long, unique passphrase.
```bash
read -rsp 'Passphrase: ' ADMIN_PASSWORD && export ADMIN_PASSWORD && docker compose -f docker-compose.yml -f docker-compose.vps.yml --profile tools run --rm -e ADMIN_PASSWORD tools npx tsx scripts/create-admin.ts YOUR_EMAIL OWNER; unset ADMIN_PASSWORD
```

---

## Part 4. The repository

`Lipford-Dutch/pleasureislanddesign.com` holds both the marketing site (top level) and the shop (`swag-store/`).

| Path in `swag-store/` | What it is |
|---|---|
| `apps/web/` | The shop: Next.js 15, TypeScript, Prisma, Tailwind |
| `apps/web/prisma/catalog.ts` | Product list |
| `apps/web/public/products/`, `public/brand/` | Pictures, logo |
| `infra/` | Web server, database and backup setup |
| `scripts/` | Photo pipeline, illustrations, smoke test |
| `docs/DEPLOY.md` | Installing and updating |
| `docs/SECURITY_CHECKLIST.md` | Go-live security list |
| `docs/handoff/` | Status, runbook and history for whoever works on it next |

**Merging to `main` publishes the marketing site automatically.** It does not update the shop, which is deployed separately.

### Three ways to run it
| Mode | Command adds | For |
|---|---|---|
| Lab pilot | `-f docker-compose.pilot.yml` | Testing on your own network |
| Shared server (now) | `-f docker-compose.vps.yml` | Behind an existing nginx |
| Stand-alone | nothing | A server of its own |

### Before taking real orders
- [ ] Admin account created, authenticator enrolled
- [ ] Real Turnstile keys
- [ ] Real `$Cashtag`
- [ ] Real prices and stock on the products already showing
- [ ] SMTP set up, test email received
- [ ] Backups on, one restore tested
- [ ] Tax rates confirmed with a CPA
