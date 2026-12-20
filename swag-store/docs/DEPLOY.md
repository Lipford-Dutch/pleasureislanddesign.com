# Deploy — shop.pleasureislanddesign.com

Prerequisites: a Linux VPS with Docker Engine 24+ and the Compose plugin, ports 80/443 open, and DNS `shop.pleasureislanddesign.com` pointing at the server.

```bash
git clone <this repo> pid-swag-shop && cd pid-swag-shop
cp .env.example .env && chmod 600 .env   # fill in every value; generate secrets with the commands shown
mkdir -p backups infra/certbot/conf infra/certbot/www
```

**1. First TLS certificate.** Nginx can't start without one, so the first run uses certbot standalone:
```bash
docker compose run --rm -p 80:80 --entrypoint certbot certbot certonly --standalone -d shop.pleasureislanddesign.com --agree-tos -m pleasureislanddesign@gmail.com --no-eff-email
```

**2. Start everything.** `migrate` runs first and must succeed before `web` starts:
```bash
docker compose up -d --build
docker compose ps
```

**3. Seed the catalog and create the owner account:**
```bash
docker compose run --rm tools npm run db:seed
docker compose run --rm -e ADMIN_PASSWORD='a-long-unique-passphrase' tools npx tsx scripts/create-admin.ts you@pleasureislanddesign.com OWNER
```
Then open `https://shop.pleasureislanddesign.com/admin/login` and enroll an authenticator app.

**4. Webhooks**
- PayPal: Developer Dashboard → your app → Webhooks → `https://shop.pleasureislanddesign.com/api/webhooks/paypal`, events `PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.DENIED` and `PAYMENT.CAPTURE.REFUNDED`. Put the webhook ID in `.env`.
- Square (only if `CASHAPP_MODE=automated`): subscribe to `payment.updated` and `refund.updated` at `/api/webhooks/square`.

**Updating:** `git pull && docker compose up -d --build`. Migrations apply automatically.

**Restore a backup** (on a machine that has the age private key):
```bash
age -d -i key.txt backups/pid-YYYYmmdd-HHMM.dump.age | docker compose exec -T db pg_restore -U pid_owner -d pid_shop --clean --if-exists
```

**Running under `/shop` on the main domain instead:** keep this app on the subdomain and redirect `pleasureislanddesign.com/shop/*` to `shop.pleasureislanddesign.com/$1` (301) in the main site's host config. Path-prefix hosting would need `basePath` and a second set of CSP and cookie rules, so it isn't recommended.
