import "server-only";
import { z } from "zod";

/** Validated at boot. A missing secret crashes startup instead of failing open later. */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url(),
  DATABASE_URL: z.string().min(1),
  /** 32-byte base64 key for AES-256-GCM (TOTP secrets) — `openssl rand -base64 32` */
  APP_ENCRYPTION_KEY: z.string().refine((v) => Buffer.from(v, "base64").length === 32, "must be 32 bytes base64"),
  /** Pepper for hashing IPs / emails in rate-limit buckets and logs. */
  APP_HASH_PEPPER: z.string().min(32),

  /** "off" launches without a PayPal Business account: PayPal and Venmo are hidden and refused. */
  PAYPAL_MODE: z.enum(["on", "off"]).default("on"),
  PAYPAL_ENV: z.enum(["sandbox", "live"]).default("sandbox"),
  PAYPAL_CLIENT_ID: z.string().optional(),
  PAYPAL_CLIENT_SECRET: z.string().optional(),
  PAYPAL_WEBHOOK_ID: z.string().optional(),

  CASHAPP_MODE: z.enum(["automated", "manual", "off"]).default("manual"),
  SQUARE_ENV: z.enum(["sandbox", "production"]).default("sandbox"),
  SQUARE_ACCESS_TOKEN: z.string().optional(),
  SQUARE_LOCATION_ID: z.string().optional(),
  SQUARE_WEBHOOK_SIGNATURE_KEY: z.string().optional(),
  SQUARE_WEBHOOK_URL: z.string().url().optional(),
  SQUARE_API_VERSION: z.string().optional(),

  TURNSTILE_SITE_KEY: z.string().optional(),
  TURNSTILE_SECRET_KEY: z.string().optional(),

  SMTP_URL: z.string().optional(), // smtp://user:pass@host:587 — Resend/Postmark both expose SMTP
  MAIL_FROM: z.string().default("Pleasure Island Design <shop@pleasureislanddesign.com>"),
  ADMIN_NOTIFY_EMAIL: z.string().email().optional(),

  METRICS_TOKEN: z.string().optional(),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(3).default(1),
}).superRefine((e, ctx) => {
  if (e.PAYPAL_MODE === "on") {
    for (const k of ["PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET", "PAYPAL_WEBHOOK_ID"] as const) {
      if (!e[k]) ctx.addIssue({ code: "custom", path: [k], message: "required when PAYPAL_MODE=on (set PAYPAL_MODE=off to launch without PayPal)" });
    }
  }
  if (e.CASHAPP_MODE === "automated") {
    for (const k of ["SQUARE_ACCESS_TOKEN", "SQUARE_LOCATION_ID", "SQUARE_WEBHOOK_SIGNATURE_KEY", "SQUARE_WEBHOOK_URL", "SQUARE_API_VERSION"] as const) {
      if (!e[k]) ctx.addIssue({ code: "custom", path: [k], message: "required when CASHAPP_MODE=automated" });
    }
  }
  if (e.NODE_ENV === "production" && !e.TURNSTILE_SECRET_KEY) {
    ctx.addIssue({ code: "custom", path: ["TURNSTILE_SECRET_KEY"], message: "required in production" });
  }
});

export type Env = z.infer<typeof schema>;
let cached: Env | undefined;
export function env(): Env {
  // Empty strings from env files mean "unset" (so optional secrets can't be satisfied by "").
  if (!cached) cached = schema.parse(Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== "")));
  return cached;
}
