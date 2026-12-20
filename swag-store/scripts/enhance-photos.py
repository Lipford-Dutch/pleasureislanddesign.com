"""Pleasure Island Design — product photo pipeline (v2).

cutout (rembg/IS-Net) -> island cleanup -> background-referenced white balance
-> gentle exposure lift -> optional logo mockup -> cream studio backdrop with
soft navy-tinted contact shadow -> 2000/1200/600 WebP + AVIF + JPG.

Usage:
  python -I scripts/enhance-photos.py <manifest.json> <out_dir> <logo.png> <font.ttf>

Manifest entries: {"name", "src", "logo": {cx, cy, w} | null, "fill": float, "rotate": deg}
Logo coords are fractions of the cropped product cutout (cx/cy = logo center,
w = logo width). Any image with a logo gets a burned-in "Illustration" label
per Brand Kit §Creative Guardrails, because it shows decoration that was not
photographed.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageOps, ImageFilter, ImageEnhance, ImageDraw, ImageFont
from rembg import remove, new_session
from scipy import ndimage

MANIFEST, OUT, LOGO, FONT = sys.argv[1:5]
ONLY = set(sys.argv[5].split(",")) if len(sys.argv) > 5 else None
CREAM = (249, 246, 241)       # --pid-cream
NAVY_DARK = (15, 30, 48)      # --pid-navy-dark
CANVAS = 2000

session = new_session("isnet-general-use")
os.makedirs(OUT, exist_ok=True)
logo_src = Image.open(LOGO).convert("RGBA")


def clean_mask(alpha: Image.Image) -> Image.Image:
    """Drop stray islands: keep the largest region and any region >=10% of it."""
    a = np.asarray(alpha)
    lab, n = ndimage.label(a > 100)
    if n <= 1:
        return alpha
    sizes = ndimage.sum(np.ones_like(a), lab, range(1, n + 1))
    keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= sizes.max() * 0.10])
    keep = ndimage.binary_dilation(keep, iterations=6)  # keep soft edges
    return Image.fromarray(np.where(keep, a, 0).astype(np.uint8))


def white_balance_from_background(rgb, alpha, strength=0.7):
    """Bedding / door behind the product is near-neutral: use it as the grey card."""
    a = np.asarray(rgb).astype(np.float32)
    bg = (np.asarray(alpha) < 5)
    lum = a.mean(axis=2)
    ref = bg & (lum > 120)
    if ref.sum() < 5000:
        return rgb
    med = np.median(a[ref], axis=0)
    gain = np.clip(med.mean() / np.maximum(med, 1), 0.85, 1.15)
    gain = 1 + (gain - 1) * strength
    return Image.fromarray(np.clip(a * gain, 0, 255).astype(np.uint8))


def lift_exposure(rgb, alpha):
    """Brighten only (never crush), capped at +25%, so saturated fabrics keep their hue."""
    a = np.asarray(rgb).astype(np.float32)
    m = np.asarray(alpha) > 200
    hi = np.percentile(a[m].max(axis=1), 99.7)
    gain = min(1.25, 245.0 / max(hi, 1))
    if gain <= 1.01:
        return rgb
    return Image.fromarray(np.clip(a * gain, 0, 255).astype(np.uint8))


def apply_logo(prod: Image.Image, spec) -> Image.Image:
    """Composite the official lockup as if printed: follows fabric shading + folds."""
    W, H = prod.size
    lw = int(W * spec["w"])
    lg = logo_src.copy()
    lg = lg.resize((lw, round(lg.height * lw / lg.width)), Image.LANCZOS)
    x = int(W * spec["cx"] - lg.width / 2)
    y = int(H * spec["cy"] - lg.height / 2)
    region = prod.crop((x, y, x + lg.width, y + lg.height)).convert("RGBA")
    fab = np.asarray(region.convert("L")).astype(np.float32)
    shade = np.clip(fab / max(np.median(fab), 1), 0.72, 1.15)[..., None]
    la = np.asarray(lg).astype(np.float32)
    la[..., :3] = np.clip(la[..., :3] * shade, 0, 255)
    la[..., 3] *= 0.94 * (np.asarray(region)[..., 3] / 255.0)  # stay inside garment
    printed = Image.fromarray(la.astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
    out = prod.copy()
    out.alpha_composite(printed, (x, y))
    return out


def label(img: Image.Image, text: str) -> Image.Image:
    d = ImageDraw.Draw(img)
    f = ImageFont.truetype(FONT, 34)
    tw = d.textlength(text, font=f)
    pad, x, y = 18, 40, CANVAS - 40 - 34 - 36
    d.rounded_rectangle([x, y, x + tw + pad * 2, y + 34 + 36], radius=8,
                        fill=NAVY_DARK + (230,))
    d.text((x + pad, y + 16), text, font=f, fill=CREAM)
    return img


items = json.load(open(MANIFEST))
for it in items:
    name = it["name"]
    if ONLY and name not in ONLY:
        continue
    im = ImageOps.exif_transpose(Image.open(it["src"])).convert("RGB")
    if it.get("rotate"):
        im = im.rotate(it["rotate"], expand=True)
    im.thumbnail((2400, 2400), Image.LANCZOS)
    alpha = remove(im, session=session, post_process_mask=True, only_mask=True)
    alpha = clean_mask(alpha)
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))

    rgb = white_balance_from_background(im, alpha)
    rgb = lift_exposure(rgb, alpha)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.04)
    rgb = rgb.filter(ImageFilter.UnsharpMask(radius=2, percent=60, threshold=3))

    prod = rgb.convert("RGBA")
    prod.putalpha(alpha)
    prod = prod.crop(alpha.point(lambda v: 255 if v > 20 else 0).getbbox())
    if it.get("logo"):
        prod = apply_logo(prod, it["logo"])

    fill = it.get("fill", 0.78)
    scale = (CANVAS * fill) / max(prod.size)
    prod = prod.resize((round(prod.width * scale), round(prod.height * scale)), Image.LANCZOS)

    canvas = Image.new("RGBA", (CANVAS, CANVAS), CREAM + (255,))
    x = (CANVAS - prod.width) // 2
    y = (CANVAS - prod.height) // 2 + int(CANVAS * 0.015)
    shadow_col = Image.new("RGBA", (CANVAS, CANVAS), NAVY_DARK + (255,))
    sh = Image.new("L", (CANVAS, CANVAS), 0)
    d = ImageDraw.Draw(sh)
    sw, shh = int(prod.width * 0.8), int(CANVAS * 0.03)
    cx, cy = CANVAS // 2, y + prod.height - shh // 3
    d.ellipse([cx - sw // 2, cy - shh // 2, cx + sw // 2, cy + shh // 2], fill=60)
    canvas = Image.composite(shadow_col, canvas, sh.filter(ImageFilter.GaussianBlur(28)))
    amb = Image.new("L", (CANVAS, CANVAS), 0)
    amb.paste(prod.split()[-1].point(lambda v: int(v * 0.16)), (x + 6, y + 14))
    canvas = Image.composite(shadow_col, canvas, amb.filter(ImageFilter.GaussianBlur(22)))
    canvas.alpha_composite(prod, (x, y))
    if it.get("logo"):
        canvas = label(canvas, "Illustration \u00b7 logo placement mockup")
    final = canvas.convert("RGB")

    for size in (2000, 1200, 600):
        v = final if size == 2000 else final.resize((size, size), Image.LANCZOS)
        v.save(os.path.join(OUT, f"{name}-{size}.webp"), quality=86, method=6)
        v.save(os.path.join(OUT, f"{name}-{size}.avif"), quality=60)
    final.save(os.path.join(OUT, f"{name}-2000.jpg"), quality=90, optimize=True, progressive=True)
    print("done", name, flush=True)
