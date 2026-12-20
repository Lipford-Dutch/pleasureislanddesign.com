import "server-only";
import type { Prisma } from "@prisma/client";
import { db, type Tx } from "./db";

/** Append-only admin audit trail. DB role grants INSERT/SELECT only on "AuditLog". */
export function audit(
  actorId: string, action: string, target: string, details?: Prisma.InputJsonValue, ipHash?: string, tx: Tx = db,
) {
  return tx.auditLog.create({ data: { actorId, action, target, details, ipHash } });
}
