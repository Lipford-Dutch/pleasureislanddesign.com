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

## Deploying behind an nginx that is already on the host

This is how `shop.pleasureislanddesign.com` runs on the `cbgoc-cloud` VPS, where nginx
already serves another site on 80/443 and certbot is already installed. The stack brings
no edge of its own: the app listens on loopback and the host nginx proxies to it.

```bash
# On the VPS
mkdir -p /opt/pid-swag-shop            # then rsync the swag-store/ tree here
cd /opt/pid-swag-shop
cp .env.example .env && chmod 600 .env # generate secrets ON the server
docker compose -f docker-compose.yml -f docker-compose.vps.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.vps.yml --profile tools \
  run --rm tools npm run db:seed
```

`docker-compose.vps.yml` publishes the app on `127.0.0.1:3001` and disables the nginx,
certbot and backup services. Port 3001 rather than 3000 because Grafana holds 3000 on
that host — check `ss -ltnp` before assuming a port is free.

Then the host nginx, in three additive steps. Nothing here edits an existing vhost:

```bash
# 1. http-context zones and the loopback upstream (all names prefixed pid_)
cp infra/nginx/host/pid-swag-zones.conf /etc/nginx/conf.d/

# 2. a temporary vhost so certbot can answer the HTTP-01 challenge; --standalone
#    cannot be used because port 80 is taken
mkdir -p /var/www/certbot
sed "s|\${SHOP_HOST}|$SHOP_HOST|g" infra/nginx/host/pid-swag-acme.conf.template \
  > /etc/nginx/conf.d/pid-swag-acme.conf
nginx -t && systemctl reload nginx

# 3. once DNS for $SHOP_HOST points at this server:
certbot certonly --webroot -w /var/www/certbot -d "$SHOP_HOST"
sed "s|\${SHOP_HOST}|$SHOP_HOST|g" infra/nginx/host/shop.conf.template \
  > /etc/nginx/sites-available/pid-swag-shop
ln -sf /etc/nginx/sites-available/pid-swag-shop /etc/nginx/sites-enabled/
rm -f /etc/nginx/conf.d/pid-swag-acme.conf   # shop.conf carries its own acme location
nginx -t && systemctl reload nginx
```

Always gate the reload on `nginx -t`, and if it fails remove the files just added rather
than leaving a shared host in a broken state.

Two differences from the container vhost are deliberate: there is no `default_server` /
`ssl_reject_handshake` block, because a second default server on the same port is a
configuration error on a host that already has one; and `ssl_protocols TLSv1.3` is set in
the server block rather than http context, so it cannot narrow TLS for the other sites.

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

Day-to-day operation, rollback and troubleshooting are in [handoff/RUNBOOK.md](handoff/RUNBOOK.md). Use `SEED_PREVIEW=1` when seeding a pilot to see draft products; never in production.
