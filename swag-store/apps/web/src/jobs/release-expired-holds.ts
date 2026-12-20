/**
 * Cron job (runs every 5 min from the `jobs` compose service):
 *  - cancels unpaid orders whose inventory hold expired (manual Cash App 24h, PayPal 2h, COD 1h)
 *  - prunes rate-limit rows and idempotency keys older than 24h/7d
 */
import { releaseExpiredHolds } from "../lib/orders";
import { pruneRateLimits } from "../lib/rate-limit";
import { db } from "../lib/db";
import { logger } from "../lib/logger";

async function main() {
  const released = await releaseExpiredHolds();
  const rl = await pruneRateLimits();
  const idem = await db.idempotencyKey.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 7 * 86400_000) } } });
  logger.info("maintenance_run", { released, rateLimitRowsPruned: rl.count, idempotencyKeysPruned: idem.count });
}
main().catch((e) => { logger.error("maintenance_failed", { err: e }); process.exitCode = 1; }).finally(() => db.$disconnect());
