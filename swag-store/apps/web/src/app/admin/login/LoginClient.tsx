"use client";
import { useRef, useState } from "react";
import Script from "next/script";
import { useRouter } from "next/navigation";

type Step = "password" | "mfa" | "enroll";

/** Two-step staff sign-in: password (+Turnstile) → TOTP. First sign-in enrolls an authenticator app. */
export function LoginClient({ nonce, turnstileSiteKey }: { nonce: string; turnstileSiteKey: string | null }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("password");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [enroll, setEnroll] = useState<{ secret: string; qrSvg: string } | null>(null);
  const captchaEl = useRef<HTMLDivElement>(null);
  const captcha = useRef<{ id?: string; token: string | null }>({ token: null });

  const post = async (url: string, body: unknown) => {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message ?? (r.status === 401 ? "Email or password not recognized." : r.status === 429 ? "Too many attempts — wait a few minutes." : "Sign-in failed."));
    return j;
  };
  const run = (fn: () => Promise<void>) => async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr(null); setBusy(true);
    try { await fn(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };

  const input = "rounded-sm border-2 border-cream-dark px-3 py-2 font-normal";
  return (
    <div className="container-pid flex justify-center py-16">
      <div className="w-full max-w-sm rounded-md bg-white p-8 shadow-md">
        <p className="eyebrow text-sage-dark">Staff only</p>
        <h1 className="mt-1 text-2xl">Shop admin sign-in</h1>
        {step === "password" && (
          <form className="mt-6 grid gap-4" onSubmit={run(async () => {
            const f = new FormData(document.getElementById("pw-form") as HTMLFormElement);
            try {
              const j = await post("/api/admin/login", { email: f.get("email"), password: f.get("password"), turnstileToken: captcha.current.token ?? undefined });
              if (j.next === "mfa_enroll") {
                const g = await fetch("/api/admin/mfa"); const e2 = await g.json();
                setEnroll({ secret: e2.secret, qrSvg: e2.qrSvg }); setStep("enroll");
              } else setStep("mfa");
            } finally { if (turnstileSiteKey) { window.turnstile?.reset(captcha.current.id); captcha.current.token = null; } }
          })} id="pw-form">
            <label className="grid gap-1 text-sm font-bold">Email<input name="email" type="email" autoComplete="username" required className={input} /></label>
            <label className="grid gap-1 text-sm font-bold">Password<input name="password" type="password" autoComplete="current-password" required className={input} /></label>
            {turnstileSiteKey && <div ref={captchaEl} />}
            <button disabled={busy} className="btn btn-gold">{busy ? "Checking…" : "Continue"}</button>
          </form>
        )}
        {(step === "mfa" || step === "enroll") && (
          <form className="mt-6 grid gap-4" onSubmit={run(async () => {
            const code = (document.getElementById("totp") as HTMLInputElement).value.trim();
            await post("/api/admin/mfa", { code, enrollSecret: step === "enroll" ? enroll?.secret : undefined });
            router.push("/admin/orders"); router.refresh();
          })}>
            {step === "enroll" && enroll && (
              <div className="text-sm">
                <p>First sign-in: scan this with an authenticator app (1Password, Google Authenticator, Authy), then enter the 6-digit code.</p>
                <div className="mx-auto my-4 w-48" dangerouslySetInnerHTML={{ __html: enroll.qrSvg }} />
                <p className="break-all text-xs text-ink-muted">Manual key: <code>{enroll.secret}</code></p>
              </div>
            )}
            <label className="grid gap-1 text-sm font-bold">Authenticator code
              <input id="totp" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus className={`${input} text-center text-xl tracking-[0.4em]`} />
            </label>
            <button disabled={busy} className="btn btn-gold">{busy ? "Verifying…" : "Sign in"}</button>
          </form>
        )}
        {err && <p role="alert" className="mt-4 text-sm text-danger">{err}</p>}
      </div>
      {turnstileSiteKey && step === "password" && (
        <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" nonce={nonce} strategy="afterInteractive"
          onLoad={() => { if (captchaEl.current && window.turnstile) captcha.current.id = window.turnstile.render(captchaEl.current, { sitekey: turnstileSiteKey, callback: (t) => (captcha.current.token = t), "expired-callback": () => (captcha.current.token = null) }); }} />
      )}
    </div>
  );
}
