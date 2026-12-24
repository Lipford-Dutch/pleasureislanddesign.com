import { brand } from "@config/brand.config";

/**
 * Pre-optimized AVIF/WebP/JPG from scripts/enhance-photos.py (600/1200/2000 square).
 * kind="mockup" | "ai" renders the Brand Kit's visible Illustration label in markup too,
 * so the disclosure survives even if the burned-in label is cropped by a layout.
 */
export function ProductImage({ basePath, alt, kind = "photo", sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw", priority = false }: {
  basePath: string; alt: string; kind?: string; sizes?: string; priority?: boolean;
}) {
  const set = (ext: string) => [600, 1200, 2000].map((w) => `${basePath}-${w}.${ext} ${w}w`).join(", ");
  const label = kind === "ai" ? brand.guardrails.aiImageLabel : kind === "mockup" ? brand.guardrails.mockupImageLabel : null;
  return (
    <figure className="relative aspect-square overflow-hidden rounded-md bg-cream">
      <picture>
        <source type="image/avif" srcSet={set("avif")} sizes={sizes} />
        <source type="image/webp" srcSet={set("webp")} sizes={sizes} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${basePath}-2000.jpg`} alt={label ? `${alt} (${label})` : alt} width={2000} height={2000}
          loading={priority ? "eager" : "lazy"} decoding="async" fetchPriority={priority ? "high" : "auto"} className="h-full w-full object-cover" />
      </picture>
      {label && <figcaption className={kind === "ai" ? "ai-label ai-label-cover" : "ai-label"}>{label}</figcaption>}
    </figure>
  );
}
