"use client";
import { useState, type ReactNode } from "react";
import { ProductImage } from "./ProductImage";
import { VariantPicker, type PickerVariant } from "./VariantPicker";

type Img = { basePath: string; alt: string; kind: string; color: string | null };

/** Gallery + buy box; picking a color swaps to that color's photo. */
export function ProductView({ images, variants, intro, details }: { images: Img[]; variants: PickerVariant[]; intro: ReactNode; details: ReactNode }) {
  const [active, setActive] = useState(0);
  const main = images[active] ?? images[0];
  return (
    <article className="container-pid grid gap-10 py-12 lg:grid-cols-2">
      <div>
        {main && <ProductImage basePath={main.basePath} alt={main.alt} kind={main.kind} priority sizes="(min-width: 1024px) 50vw, 100vw" />}
        {images.length > 1 && (
          <ul className="mt-4 grid grid-cols-4 gap-3" aria-label="More photos">
            {images.map((im, i) => (
              <li key={im.basePath}>
                <button type="button" onClick={() => setActive(i)} aria-label={`Show photo: ${im.alt}`} aria-current={i === active}
                  className={`block w-full rounded-md border-2 ${i === active ? "border-gold" : "border-transparent hover:border-sage"}`}>
                  <ProductImage basePath={im.basePath} alt="" kind="photo" sizes="120px" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        {intro}
        <div className="mt-8">
          <VariantPicker variants={variants} onColor={(c) => { const i = images.findIndex((im) => im.color === c); if (i >= 0) setActive(i); }} />
        </div>
        {details}
      </div>
    </article>
  );
}
