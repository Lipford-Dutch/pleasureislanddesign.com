#!/usr/bin/env bash
# Rebuild every AI product illustration. Needs Docker; one render at a time, capped at 9 low-priority CPUs and 5 GB: running
# four at once at 2000 px took down a 22 GB machine.
#   ./scripts/illustrations/render.sh            # writes into apps/web/public/products
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$HERE/../../.." && pwd); WEB="$REPO/swag-store/apps/web"
W=$(mktemp -d); trap 'rm -rf "$W"' EXIT; mkdir "$W/out"
cp "$HERE"/*.py "$WEB"/public/fonts/{Lato-Bold,Lato-Regular,PlayfairDisplay-Variable}.woff2 "$W/"
docker build -q -t pid-render "$HERE" >/dev/null
run() { docker run --rm --cpus 9 --memory 5g --cpu-shares 256 --user "$(id -u)" -e HOME=/tmp -v "$W:/s" -v "$REPO/img:/img:ro" -w /s pid-render "$@"; }
# The official lockup, rasterized and never redrawn: dark version for light goods, reversed for dark.
run rsvg-convert -w 2600 /img/pid-logo-v2-outlined.svg -o /s/logo-dark.png
run rsvg-convert -w 2600 /img/pid-logo-v2-reversed-outlined.svg -o /s/logo-rev.png
run python -c "from PIL import Image
for n in ('logo-dark','logo-rev'): i=Image.open(n+'.png'); i.crop(i.getbbox()).save(n+'.png')"
run python magnet_art.py
export W; jobs=(); names=()
for c in grey olive maroon; do
  for k in men-ss:polo-mens-shortsleeve women-ss:polo-womens-shortsleeve men-tank:tank-mens women-tank:tank-womens; do
    jobs+=("garments.py ${k%:*} $c /s/${k#*:}-$c.png 1600 20"); names+=("${k#*:}-$c.png=${k#*:}-$c"); done
  jobs+=("goods.py cap $c /s/cap-painters-$c.png 1600 32"); names+=("cap-painters-$c.png=cap-painters-$c"); done
for k in stirrer:paint-stirrers booties:painters-booties magnet:fridge-magnet; do
  jobs+=("goods.py ${k%:*} x /s/${k#*:}.png 1600 32"); names+=("${k#*:}.png=${k#*:}"); done
printf '%s\n' "${jobs[@]}" | xargs -P1 -I{} sh -c \
  'docker run --rm --cpus 9 --memory 5g --cpu-shares 256 --user "$(id -u)" -e HOME=/tmp -v "$W:/s" -w /s pid-render python {} >/dev/null'
run python finish.py "${names[@]}"
cp "$W"/out/* "$WEB/public/products/"
