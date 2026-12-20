-- Applied after every `prisma migrate deploy` (idempotent).
-- Audit log is append-only for the app role, and tamper-evident even for the owner.
REVOKE UPDATE, DELETE, TRUNCATE ON "AuditLog" FROM pid_app;
GRANT SELECT, INSERT ON "AuditLog" TO pid_app;

CREATE OR REPLACE FUNCTION audit_log_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'AuditLog is append-only';
END $$;
DROP TRIGGER IF EXISTS audit_log_no_mutation ON "AuditLog";
CREATE TRIGGER audit_log_no_mutation BEFORE UPDATE OR DELETE ON "AuditLog"
  FOR EACH ROW EXECUTE FUNCTION audit_log_immutable();

-- Order history is never hard-deleted by the app either.
REVOKE DELETE ON "Order", "OrderItem", "OrderEvent", "PaymentTransaction" FROM pid_app;
