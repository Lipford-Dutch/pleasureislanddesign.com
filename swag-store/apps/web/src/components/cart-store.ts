"use client";
import { useSyncExternalStore } from "react";

/** Bag = [{variantId, quantity}] only. Prices/labels are always fetched from the server. */
export type CartLine = { variantId: string; quantity: number };
const KEY = "pid-bag-v1";
const listeners = new Set<() => void>();
let cache: CartLine[] | null = null;

function read(): CartLine[] {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(raw)
      ? raw.filter((l) => typeof l?.variantId === "string" && Number.isInteger(l?.quantity) && l.quantity > 0 && l.quantity <= 25).slice(0, 30)
      : [];
  } catch { cache = []; }
  return cache!;
}
function write(next: CartLine[]) {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: bag lives in memory */ }
  listeners.forEach((l) => l());
}

export const cart = {
  add(variantId: string, qty = 1) {
    const lines = [...read()];
    const i = lines.findIndex((l) => l.variantId === variantId);
    if (i >= 0) lines[i] = { variantId, quantity: Math.min(25, lines[i]!.quantity + qty) };
    else lines.push({ variantId, quantity: qty });
    write(lines);
  },
  set(variantId: string, qty: number) {
    write(qty <= 0 ? read().filter((l) => l.variantId !== variantId) : read().map((l) => (l.variantId === variantId ? { variantId, quantity: Math.min(25, qty) } : l)));
  },
  clear: () => write([]),
};

const EMPTY: CartLine[] = [];
export function useCart(): CartLine[] {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); const s = (e: StorageEvent) => e.key === KEY && ((cache = null), cb()); window.addEventListener("storage", s); return () => { listeners.delete(cb); window.removeEventListener("storage", s); }; },
    read,
    () => EMPTY,
  );
}
