"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function CodVerify({ token }: { token: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function post(path: string, body?: object) {
    setBusy(true); setMsg(null);
    const res = await fetch(`/api/orders/${token}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : "{}" });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    return { ok: res.ok, j };
  }

  return (
    <section className="mt-8 rounded-md bg-white p-6 shadow-md" aria-labelledby="cod-h">
      <h2 id="cod-h" className="text-2xl">Confirm your local order</h2>
      <p className="mt-2">We emailed you a 6-digit code. Enter it to confirm your pay-in-person order.</p>
      <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={async (e) => {
        e.preventDefault();
        const r = await post("cod-verify", { code });
        if (r.ok) router.refresh(); else setMsg(r.j.message ?? "That code didn't work.");
      }}>
        <label className="text-sm font-bold">Verification code
          <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code"
            className="mt-1 block w-40 rounded-sm border-2 border-cream-dark px-3 py-2 text-center font-display text-2xl tracking-[.3em]" required />
        </label>
        <button className="btn btn-gold" disabled={busy || code.length !== 6}>Confirm</button>
        <button type="button" className="btn btn-outline" disabled={busy} onClick={async () => { const r = await post("cod-resend"); setMsg(r.ok ? "A new code is on its way." : r.j.message ?? "Please wait before requesting another code."); }}>Resend code</button>
      </form>
      <p role="alert" aria-live="polite" className="mt-3 text-sm text-danger">{msg}</p>
    </section>
  );
}
