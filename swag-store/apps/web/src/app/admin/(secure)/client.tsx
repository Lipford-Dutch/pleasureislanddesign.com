"use client";
import { createContext, useContext, useState } from "react";
import { useRouter } from "next/navigation";

const Ctx = createContext<{ csrf: string; role: string }>({ csrf: "", role: "VIEWER" });
export function AdminCsrfProvider({ csrf, role, children }: { csrf: string; role: string; children: React.ReactNode }) {
  return <Ctx.Provider value={{ csrf, role }}>{children}</Ctx.Provider>;
}
export const useAdmin = () => useContext(Ctx);

/** fetch() wrapper that attaches the CSRF token to every state-changing admin call. */
export function useAdminFetch() {
  const { csrf } = useAdmin();
  return async (url: string, body: unknown) => {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "x-csrf-token": csrf }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.message ?? j.error ?? `HTTP ${res.status}`);
    return j;
  };
}

export function LogoutButton() {
  const router = useRouter();
  return (
    <button type="button" className="btn btn-outline !min-h-0 !py-1 text-sm" onClick={async () => { await fetch("/api/admin/logout", { method: "POST" }); router.push("/admin/login"); }}>
      Sign out
    </button>
  );
}

/** Generic action button with confirm + inline error. */
export function ActionButton({ label, confirm, run, tone = "gold" }: { label: string; confirm?: string; run: () => Promise<unknown>; tone?: "gold" | "sage" | "navy" | "outline" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col">
      <button type="button" disabled={busy} className={`btn btn-${tone} !min-h-0 !px-3 !py-1 text-sm`}
        onClick={async () => {
          if (confirm && !window.confirm(confirm)) return;
          setBusy(true); setErr(null);
          try { await run(); router.refresh(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
        }}>{busy ? "…" : label}</button>
      {err && <span role="alert" className="text-xs text-danger">{err}</span>}
    </span>
  );
}
