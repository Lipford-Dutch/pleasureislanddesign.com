#!/usr/bin/env bash
# End-to-end checks for the PID swag store.
#
#   ./scripts/smoke-test.sh                             # against http://localhost:3000
#   BASE=https://shop.pleasureislanddesign.com ./scripts/smoke-test.sh
#
# Read-only apart from the orders it places, so point it at a staging database
# or expect a handful of test orders in the admin queue.
set -uo pipefail

BASE="${BASE:-http://localhost:3000}"
# Cloudflare's always-passing test token. Against a real site, set TURNSTILE_TOKEN
# to a token solved in a browser, or the order checks will report captcha_required.
TURNSTILE_TOKEN="${TURNSTILE_TOKEN:-XXXX.DUMMY.TOKEN.XXXX}"
PASS=0; FAIL=0

ok()   { PASS=$((PASS+1)); printf '  \033[32mPASS\033[0m  %s\n' "$1"; }
bad()  { FAIL=$((FAIL+1)); printf '  \033[31mFAIL\033[0m  %s\n     expected: %s\n     actual:   %s\n' "$1" "$2" "$3"; }
check(){ [ "$2" = "$3" ] && ok "$1" || bad "$1" "$2" "$3"; }

code() { curl -sS -o /dev/null -w '%{http_code}' "$@"; }
post() { # post <path> <json> [extra curl args...]
  local p="$1" body="$2"; shift 2
  curl -sS -X POST "$BASE$p" -H 'content-type: application/json' \
       -H "origin: $BASE" --data-binary "$body" "$@"
}

echo "Testing $BASE"
echo

# --- 1-2. Liveness and readiness -------------------------------------------
check "healthz responds 200"                 200 "$(code "$BASE/api/healthz")"
check "readyz responds 200 (db reachable)"   200 "$(code "$BASE/api/readyz")"

# --- 3-6. Public pages render ----------------------------------------------
HOME=$(curl -sS "$BASE/")
check "home page responds 200"               200 "$(code "$BASE/")"
grep -q 'Back to Main Site' <<<"$HOME" \
  && ok "home page links back to the main site" \
  || bad "home page links back to the main site" "link present" "not found"

SLUG=$(grep -oE '/products/[a-z0-9-]+' <<<"$HOME" | head -1 | cut -d/ -f3)
SLUG="${SLUG:-can-koozie}"
PRODUCT=$(curl -sS "$BASE/products/$SLUG")
check "product page responds 200"            200 "$(code "$BASE/products/$SLUG")"
check "cart page responds 200"               200 "$(code "$BASE/cart")"
check "checkout page responds 200"           200 "$(code "$BASE/checkout")"

# --- 7-8. Admin and metrics are not open -----------------------------------
check "admin area redirects anonymous users" 307 "$(code "$BASE/admin/orders")"
check "metrics hidden without a token"       404 "$(code "$BASE/api/metrics")"

# --- 9. Security headers ----------------------------------------------------
HEAD=$(curl -sS -D - -o /dev/null "$BASE/")
for h in "x-content-type-options: nosniff" "referrer-policy" "content-security-policy"; do
  grep -qi "^${h%%:*}:" <<<"$HEAD" \
    && ok "sends ${h%%:*} header" \
    || bad "sends ${h%%:*} header" "present" "missing"
done
for p in "/products/$SLUG" /cart /checkout /admin/login; do
  curl -sS -D - -o /dev/null "$BASE$p" | grep -qi "content-security-policy:.*nonce-" \
    && ok "CSP nonce on $p" || bad "CSP nonce on $p" "a CSP with a nonce" "missing"
done
upgrade=$(grep -ci "upgrade-insecure-requests" <<<"$HEAD" || true)
case "$BASE" in https:*) want=1 ;; *) want=0 ;; esac
check "insecure-request upgrade matches the scheme" "$want" "$upgrade"
grep -qi "content-security-policy:.*nonce-" <<<"$HEAD" \
  && ok "CSP uses a per-request nonce" \
  || bad "CSP uses a per-request nonce" "nonce- in CSP" "no nonce"

# --- 10. Server prices the cart; client price fields are ignored -------------
VARIANT=$(grep -oE '\bc[a-z0-9]{24}\b' <<<"$PRODUCT" | head -1)
if [ -z "$VARIANT" ]; then
  bad "found a purchasable variant on the product page" "a variant id" "none"
else
  ok "found a purchasable variant on the product page"
  QUOTE=$(post /api/quote "{\"items\":[{\"variantId\":\"$VARIANT\",\"quantity\":2,\"priceCents\":1}],\"fulfillment\":\"SHIP\",\"zip\":\"28401\",\"state\":\"NC\"}")
  SUB=$(grep -oE '"subtotalCents":[0-9]+' <<<"$QUOTE" | cut -d: -f2)
  TAX=$(grep -oE '"taxCents":[0-9]+' <<<"$QUOTE" | cut -d: -f2)
  if [ -n "$SUB" ] && [ "$SUB" -gt 2 ]; then
    ok "quote ignores a price sent by the browser (subtotal ${SUB}c, tax ${TAX}c)"
  else
    bad "quote ignores a price sent by the browser" "server-side subtotal" "$QUOTE"
  fi

  ORDER_BODY="{\"items\":[{\"variantId\":\"$VARIANT\",\"quantity\":1}],\"fulfillment\":\"SHIP\",\"zip\":\"28401\",\"state\":\"NC\",\"paymentMethod\":\"CASHAPP\",\"contact\":{\"name\":\"Smoke Test\",\"email\":\"smoke@example.com\",\"phone\":\"910-444-1230\"},\"address\":{\"line1\":\"1 Test St\",\"city\":\"Wilmington\",\"state\":\"NC\"},\"turnstileToken\":\"$TURNSTILE_TOKEN\"}"

  # --- 11-12. Cash-on-delivery rules ---------------------------------------
  COD_FAR="{\"items\":[{\"variantId\":\"$VARIANT\",\"quantity\":1}],\"fulfillment\":\"LOCAL_DELIVERY\",\"zip\":\"27601\",\"state\":\"NC\",\"paymentMethod\":\"COD\",\"contact\":{\"name\":\"Smoke Test\",\"email\":\"smoke@example.com\",\"phone\":\"910-444-1230\"},\"address\":{\"line1\":\"1 Test St\",\"city\":\"Raleigh\",\"state\":\"NC\"},\"turnstileToken\":\"$TURNSTILE_TOKEN\"}"
  check "cash on delivery refused outside the service area" \
        422 "$(post /api/orders "$COD_FAR" -H "idempotency-key: cod-far-$(date +%s)-$RANDOM" -o /dev/null -w '%{http_code}')"

  COD_BIG="{\"items\":[{\"variantId\":\"$VARIANT\",\"quantity\":25}],\"fulfillment\":\"LOCAL_DELIVERY\",\"zip\":\"28428\",\"state\":\"NC\",\"paymentMethod\":\"COD\",\"contact\":{\"name\":\"Smoke Test\",\"email\":\"smoke@example.com\",\"phone\":\"910-444-1230\"},\"address\":{\"line1\":\"1 Test St\",\"city\":\"Carolina Beach\",\"state\":\"NC\"},\"turnstileToken\":\"$TURNSTILE_TOKEN\"}"
  BIG=$(post /api/orders "$COD_BIG" -H "idempotency-key: cod-big-$(date +%s)-$RANDOM" -o /dev/null -w '%{http_code}')
  [ "$BIG" = "422" ] && ok "cash on delivery refused over the order limit" \
    || bad "cash on delivery refused over the order limit" "422 (or 409 if stock is short)" "$BIG"

  # --- 13-15. Order creation and idempotency --------------------------------
  KEY="smoke-$(date +%s)-$RANDOM"
  R1=$(post /api/orders "$ORDER_BODY" -H "idempotency-key: $KEY")
  if grep -q 'AWAITING_MANUAL_PAYMENT' <<<"$R1"; then
    REF=$(grep -oE 'PID-[0-9]+' <<<"$R1" | head -1)
    ok "manual Cash App order created and held ($REF)"
  else
    bad "manual Cash App order created and held" "AWAITING_MANUAL_PAYMENT" "$R1"
  fi

  R2=$(post /api/orders "$ORDER_BODY" -H "idempotency-key: $KEY")
  REF1=$(grep -oE 'PID-[0-9]+' <<<"$R1" | head -1)
  REF2=$(grep -oE 'PID-[0-9]+' <<<"$R2" | head -1)
  if [ -n "$REF1" ] && [ "$REF1" = "$REF2" ]; then
    ok "replaying the same request returns the same order"
  else
    bad "replaying the same request returns the same order" "both return ${REF1:-a reference}" "$R2"
  fi

  CHANGED=${ORDER_BODY/\"quantity\":1/\"quantity\":3}
  check "same key with a different cart is rejected" \
        422 "$(post /api/orders "$CHANGED" -H "idempotency-key: $KEY" -o /dev/null -w '%{http_code}')"
fi

# --- 16. Requests from another site are refused -----------------------------
check "cross-site order POST is refused" \
      403 "$(curl -sS -X POST "$BASE/api/orders" -H 'content-type: application/json' \
             -H 'origin: https://evil.example' --data-binary '{}' -o /dev/null -w '%{http_code}')"

echo
printf '%d passed, %d failed\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]
