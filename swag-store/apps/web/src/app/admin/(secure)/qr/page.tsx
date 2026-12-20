"use client";
import { useState } from "react";
import { useAdmin } from "../client";

/** Brand QR generator: navy #1E3A5F on white/cream, ECC M, UTM-tagged, pleasureislanddesign.com hosts only. */
export default function QrPage() {
  const { csrf } = useAdmin();
  const [url, setUrl] = useState("https://www.pleasureislanddesign.com/");
  const [content, setContent] = useState("truck-decal");
  const [background, setBackground] = useState<"white" | "cream">("white");
  const [result, setResult] = useState<{ target: string; svg: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const call = (format: "svg" | "png") => fetch("/api/admin/qr", { method: "POST", headers: { "Content-Type": "application/json", "x-csrf-token": csrf }, body: JSON.stringify({ url, content, background, format }) });

  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl">QR code generator</h1>
      <p className="mt-2 text-sm text-ink-muted">Navy on {background}, error correction M, quiet zone 4. Every code carries utm_source=swag_shop and your placement name as utm_content. Print at least 2 cm (0.8 in) square.</p>
      <form className="mt-6 grid gap-4" onSubmit={async (e) => {
        e.preventDefault(); setErr(null);
        const r = await call("svg"); const j = await r.json();
        if (!r.ok) { setErr(j.message ?? j.error ?? "Failed"); return; }
        setResult(j);
      }}>
        <label className="grid gap-1 text-sm font-bold">Destination URL<input value={url} onChange={(e) => setUrl(e.target.value)} className="rounded-sm border-2 border-cream-dark px-3 py-2 font-normal" /></label>
        <label className="grid gap-1 text-sm font-bold">Placement (utm_content)<input value={content} onChange={(e) => setContent(e.target.value)} placeholder="jobsite-card" className="rounded-sm border-2 border-cream-dark px-3 py-2 font-normal" /></label>
        <fieldset className="flex gap-4 text-sm"><legend className="mb-1 font-bold">Background</legend>
          {(["white", "cream"] as const).map((b) => <label key={b} className="flex items-center gap-2"><input type="radio" checked={background === b} onChange={() => setBackground(b)} />{b}</label>)}
        </fieldset>
        <button className="btn btn-gold w-fit">Generate</button>
        {err && <p role="alert" className="text-danger">{err}</p>}
      </form>
      {result && (
        <div className="mt-8 rounded-md bg-white p-6 shadow-md">
          <div className="mx-auto w-64" dangerouslySetInnerHTML={{ __html: result.svg }} />
          <p className="mt-4 break-all text-xs text-ink-muted">{result.target}</p>
          <div className="mt-4 flex gap-3">
            <a className="btn btn-navy !min-h-0 !py-2 text-sm" download={`pid-qr-${content}.svg`} href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(result.svg)}`}>Download SVG</a>
            <button type="button" className="btn btn-outline !min-h-0 !py-2 text-sm" onClick={async () => {
              const r = await call("png"); if (!r.ok) return setErr("PNG export failed");
              const a = document.createElement("a"); a.href = URL.createObjectURL(await r.blob()); a.download = `pid-qr-${content}.png`; a.click(); URL.revokeObjectURL(a.href);
            }}>Download PNG</button>
          </div>
        </div>
      )}
    </div>
  );
}
