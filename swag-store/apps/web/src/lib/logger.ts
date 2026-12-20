import "server-only";

/** Structured JSON logs to stdout with PII scrubbing. Card data never reaches us (SAQ-A),
 *  but we still scrub anything card-shaped as defense in depth. */
const REDACT_KEYS = /^(password|pass|secret|token|authorization|cookie|code|otp|totp|email|phone|name|address|ship_?line\d?|access_?token|card|cvv|pan)$/i;
const PATTERNS: [RegExp, string][] = [
  [/\b(?:\d[ -]?){13,19}\b/g, "[REDACTED_PAN]"],
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED_EMAIL]"],
  [/\(?\b\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b/g, "[REDACTED_PHONE]"],
];

function scrub(v: unknown, depth = 0): unknown {
  if (depth > 6) return "[depth]";
  if (typeof v === "string") return PATTERNS.reduce((s, [re, r]) => s.replace(re, r), v);
  if (Array.isArray(v)) return v.map((x) => scrub(x, depth + 1));
  if (v && typeof v === "object") {
    if (v instanceof Error) return { name: v.name, message: scrub(v.message) };
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, REDACT_KEYS.test(k) ? "[REDACTED]" : scrub(x, depth + 1)]));
  }
  return v;
}

type Level = "debug" | "info" | "warn" | "error";
function log(level: Level, msg: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, msg, ...(scrub(fields) as object) });
  (level === "error" ? process.stderr : process.stdout).write(line + "\n");
}
export const logger = {
  debug: (m: string, f?: Record<string, unknown>) => process.env.LOG_LEVEL === "debug" && log("debug", m, f),
  info: (m: string, f?: Record<string, unknown>) => log("info", m, f),
  warn: (m: string, f?: Record<string, unknown>) => log("warn", m, f),
  error: (m: string, f?: Record<string, unknown>) => log("error", m, f),
};
export { scrub as _scrubForTest };
