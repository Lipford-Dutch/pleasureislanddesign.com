# Runbook

`DC` below stands for the compose command of the environment, run from the shop's folder:

| Environment | `DC` |
|---|---|
| Production VPS | `docker compose -f docker-compose.yml -f docker-compose.vps.yml` |
| Lab pilot | `docker compose -f docker-compose.yml -f docker-compose.pilot.yml` |

## Check health
```bash
curl -s https://shop.pleasureislanddesign.com/api/healthz     # process is up
curl -s https://shop.pleasureislanddesign.com/api/readyz      # database reachable
$DC ps && $DC logs --tail 100 web
```

## Deploy an update
1. Verify locally: typecheck, tests, audit (see `AGENTS.md`).
2. Back up the database:
   ```bash
   umask 077 && mkdir -p /root/pid-backups && $DC exec -T db pg_dump -U pid_owner -Fc pid_shop > /root/pid-backups/pre-deploy-$(date +%F-%H%M).dump
   ```
3. Keep the running image for rollback: `docker tag pid-swag-shop-web pid-swag-shop-web:previous`
4. Copy the code (`rsync`, excluding `.env`, `node_modules`, `.next`, `infra/certbot`, `backups`).
5. `$DC up -d --build`. Migrations run first and must succeed.
6. If `catalog.ts` changed: `$DC --profile tools build tools && $DC --profile tools run --rm tools npm run db:seed`
7. Check health, the home page, and that the **other** site on the server still returns 200.

## Roll back
```bash
docker tag pid-swag-shop-web:previous pid-swag-shop-web && $DC up -d --no-build web
```
Restore data only if a migration damaged it: `$DC exec -T db pg_restore -U pid_owner -d pid_shop --clean --if-exists < FILE.dump`

## Show drafts on the pilot
```bash
$DC --profile tools run --rm -e SEED_PREVIEW=1 tools npm run db:seed
```
Never use `SEED_PREVIEW` in production: it publishes drafts with pretend stock.

## Common problems
| Symptom | Cause and fix |
|---|---|
| Every order fails with `bad_origin` | `APP_URL` does not match the address in the browser, port included |
| `web` will not start | A required setting is missing; the log names it |
| Compose says a variable is missing for a disabled service | It still needs a value in `.env` |
| Orders return 429 | Rate limit; wait, or lower test volume |
| Admin locked out after changing keys | `APP_ENCRYPTION_KEY` changed; restore it, or re-enroll the authenticator |
| No email arrives | `SMTP_URL` empty; log shows `email_not_configured` |
| Certificate problem | `certbot renew --dry-run`; the CAA record at `shop` must allow `letsencrypt.org` |
