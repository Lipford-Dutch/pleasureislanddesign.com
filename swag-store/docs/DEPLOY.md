# Deploy — shop.pleasureislanddesign.com

## Pilot on a lab machine (no domain, no TLS)

To exercise the store before a public hostname exists, use the pilot overlay. It publishes
`web` straight onto the host and leaves Nginx, certbot and the backup job out, so no
certificate is needed. Everything else is what production runs: the database stays on an
internal-only network, containers stay read-only, and `migrate` still gates `web`.

```bash
cp .env.example .env && chmod 600 .env
# Set APP_URL to the http:// address the machine answers on, e.g. http://10.0.0.5:3000
# Set PAYPAL_MODE=off unless you have PayPal credentials to test with.
docker compose -f docker-compose.yml -f docker-compose.pilot.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.pilot.yml --profile tools \
  run --rm tools npm run db:seed
./scripts/smoke-test.sh          # BASE=http://10.0.0.5:3000 ./scripts/smoke-test.sh
```

Two things differ from production and matter:

* **No TLS.** With a plain-HTTP `APP_URL` the admin session cookie drops its `Secure`
  flag, because a browser would otherwise refuse to store it and admin login could not
  work at all. Anyone who can watch the network can read that cookie, so run a pilot only
  on a network you trust, and set `APP_URL` back to `https://` in production.
* **Docker's published port bypasses `ufw`.** `ports:` writes its own iptables rules, so a
  host firewall that does not mention 3000 will not keep anything out. To scope the pilot
  to one subnet, either bind the port (`ports: ["127.0.0.1:3000:3000"]`) and reach it over
  an SSH tunnel, or add a `DOCKER-USER` rule.

Switch to the production stack by dropping `-f docker-compose.pilot.yml` and following the
steps below.

## Production

Prerequisites: a Linux VPS with Docker Engine 24+ and the Compose plugin, ports 80/443 open,
and a DNS A/AAAA record for your hostname pointing at the server.

The hostname lives in one place: `SHOP_HOST` in `.env`. Nginx's `server_name` and its
certificate paths are both rendered from it at container start, so nothing else needs
editing to point the store at a different name. Set `APP_URL` to `https://$SHOP_HOST`.

```bash
git clone <this repo> pid-swag-shop && cd pid-swag-shop
cp .env.example .env && chmod 600 .env   # fill in every value; generate secrets with the commands shown
mkdir -p backups infra/certbot/conf infra/certbot/www
```

**1. First TLS certificate.** Nginx can't start without one, so the first run uses certbot standalone:
```bash
docker compose run --rm -p 80:80 --entrypoint certbot certbot certonly --standalone -d "$SHOP_HOST" --agree-tos -m pleasureislanddesign@gmail.com --no-eff-email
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
