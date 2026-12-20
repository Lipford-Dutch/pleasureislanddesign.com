"use client";
import Link from "next/link";
import { useCart } from "./cart-store";

export function CartLink() {
  const n = useCart().reduce((s, l) => s + l.quantity, 0);
  return (
    <Link href="/cart" className="btn btn-gold !min-h-0 !py-2 !px-4 text-sm" aria-label={`Shopping bag, ${n} item${n === 1 ? "" : "s"}`}>
      Bag{n > 0 && <span className="rounded-full bg-navy-dark px-2 text-xs text-cream">{n}</span>}
    </Link>
  );
}
