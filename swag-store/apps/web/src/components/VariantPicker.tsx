"use client";
import { useMemo, useState } from "react";
import { cart } from "./cart-store";

export type PickerVariant = { id: string; color: string | null; size: string | null; priceLabel: string; available: number };

/** Color + size selection. Displayed price is informational; the server re-prices at checkout. */
export function VariantPicker({ variants, onColor }: { variants: PickerVariant[]; onColor?: (c: string) => void }) {
  const colors = useMemo(() => [...new Set(variants.map((v) => v.color).filter(Boolean))] as string[], [variants]);
  const sizes = useMemo(() => [...new Set(variants.map((v) => v.size).filter(Boolean))] as string[], [variants]);
  const [color, setColor] = useState(colors[0] ?? null);
  const [size, setSize] = useState(sizes.length === 1 ? sizes[0]! : null);
  const [added, setAdded] = useState(false);
  const chosen = variants.find((v) => v.color === color && v.size === size);
  const soldOut = (c: string | null, s: string | null) => (variants.find((v) => v.color === c && v.size === s)?.available ?? 0) <= 0;

  return (
    <div className="space-y-6">
      {colors.length > 0 && (
        <fieldset>
          <legend className="eyebrow mb-2">Color: <span className="normal-case tracking-normal text-ink">{color}</span></legend>
          <div className="flex flex-wrap gap-2">
            {colors.map((c) => (
              <button key={c} type="button" aria-pressed={c === color} onClick={() => { setColor(c); onColor?.(c); setAdded(false); }}
                className={`rounded-sm border-2 px-3 py-2 text-sm ${c === color ? "border-navy bg-navy text-white" : "border-cream-dark bg-white text-ink hover:border-navy"}`}>
                {c}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {sizes.length > 1 && (
        <fieldset>
          <legend className="eyebrow mb-2">Size</legend>
          <div className="flex flex-wrap gap-2">
            {sizes.map((s) => {
              const out = soldOut(color, s);
              return (
                <button key={s} type="button" disabled={out} aria-pressed={s === size} onClick={() => { setSize(s); setAdded(false); }}
                  className={`min-w-12 rounded-sm border-2 px-3 py-2 text-sm ${s === size ? "border-navy bg-navy text-white" : "border-cream-dark bg-white text-ink hover:border-navy"} disabled:cursor-not-allowed disabled:line-through disabled:opacity-50`}>
                  {s}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}
      <p className="font-display text-2xl text-navy">{chosen?.priceLabel ?? variants[0]?.priceLabel}</p>
      {chosen && chosen.available > 0 && chosen.available <= 3 && <p className="text-sm text-warning">Only {chosen.available} left in this size</p>}
      <button type="button" className="btn btn-gold w-full sm:w-auto" disabled={!chosen || chosen.available <= 0}
        onClick={() => { if (chosen) { cart.add(chosen.id); setAdded(true); } }}>
        {!chosen ? "Choose a size" : chosen.available <= 0 ? "Sold out" : "Add to bag"}
      </button>
      <p role="status" aria-live="polite" className="text-sm text-success">{added ? "Added to your bag." : ""}</p>
    </div>
  );
}
