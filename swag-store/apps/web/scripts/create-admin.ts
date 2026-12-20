/**
 * Create or reset a staff account. Run inside the tools container:
 *   docker compose run --rm tools npx tsx scripts/create-admin.ts owner@example.com OWNER
 * The password is read from ADMIN_PASSWORD (never argv, which leaks to `ps`/shell history).
 * MFA is enrolled on first sign-in at /admin/login.
 */
import { hash } from "@node-rs/argon2";
import { PrismaClient, type AdminRole } from "@prisma/client";

const email = (process.argv[2] ?? "").toLowerCase();
const role = process.argv[3] ?? "STAFF";
const password = process.env.ADMIN_PASSWORD ?? "";
if (!email || !/^\S+@\S+\.\S+$/.test(email)) throw new Error("usage: create-admin.ts <email> [OWNER|STAFF|VIEWER]");
if (!["OWNER", "STAFF", "VIEWER"].includes(role)) throw new Error("role must be OWNER, STAFF or VIEWER");
if (password.length < 14) throw new Error("set ADMIN_PASSWORD (min 14 chars)");

async function main() {
const db = new PrismaClient();
const passwordHash = await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
await db.adminUser.upsert({
  where: { email: email },
  create: { email: email, passwordHash, role: role as AdminRole },
  update: { passwordHash, role: role as AdminRole, failedLogins: 0, lockedUntil: null },
});
await db.adminSession.deleteMany({ where: { user: { email: email } } });
console.log(`admin ${email} (${role}) ready — sign in at /admin/login to enroll MFA`);
await db.$disconnect();
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
