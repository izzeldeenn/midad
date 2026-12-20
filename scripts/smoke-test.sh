#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# مِداد MIDĀD — Post-deployment smoke test
#
# Usage:
#   scripts/smoke-test.sh [BASE_URL]
#   SMOKE_ALLOW_DEGRADED=1 scripts/smoke-test.sh http://localhost:3000
#
# Verifies public pages, policy routes, security headers + CSP nonce, robots,
# sitemap and the health endpoint. When Supabase is configured it also checks
# that protected routes redirect to login.
# ---------------------------------------------------------------------------
set -euo pipefail

BASE_URL="${1:-${SITE_URL:-http://localhost:3000}}"
BASE_URL="${BASE_URL%/}"
ALLOW_DEGRADED="${SMOKE_ALLOW_DEGRADED:-0}"
TMP_DIR="$(mktemp -d /tmp/midad-smoke-XXXXXX)"
trap 'rm -rf "$TMP_DIR"' EXIT

PASS=0
FAIL=0
HEALTH_OK=0

pass() {
  PASS=$((PASS + 1))
  echo "PASS  $1"
}

fail() {
  FAIL=$((FAIL + 1))
  echo "FAIL  $1" >&2
}

warn() {
  echo "WARN  $1"
}

if ! command -v curl >/dev/null 2>&1; then
  echo "Error: curl is required." >&2
  exit 1
fi

fetch() {
  local path="$1" name="$2"
  local code
  code="$(curl -sS --max-time 20 -o "$TMP_DIR/$name.body" \
    -D "$TMP_DIR/$name.headers" -w "%{http_code}" "$BASE_URL$path")"
  printf '%s' "$code"
}

header_value() {
  local name="$1" header="$2"
  grep -i "^${header}:" "$TMP_DIR/$name.headers" | tr -d '\r' |
    sed -E "s/^[^:]+:[[:space:]]*//" | head -n 1
}

expect_status() {
  local path="$1" name="$2" expected="$3"
  local code
  code="$(fetch "$path" "$name")"
  if [ "$code" = "$expected" ]; then
    pass "$path -> $code"
  else
    fail "$path expected $expected, got $code"
  fi
}

# 1. Locale redirect & localized pages --------------------------------------

code="$(fetch "/" "root")"
location="$(header_value "root" "Location")"
case "$code" in
  301|302|303|307|308)
    if printf '%s' "$location" | grep -Eq '/ar/?$|/ar\?'; then
      pass "/ redirects to Arabic locale ($code)"
    else
      fail "/ redirects unexpectedly: $code $location"
    fi
    ;;
  *)
    fail "/ expected locale redirect, got $code"
    ;;
esac

expect_status "/ar" "ar_home" "200"
expect_status "/en" "en_home" "200"
grep -q 'dir="rtl"' "$TMP_DIR/ar_home.body" &&
  pass "/ar renders RTL" || fail "/ar missing RTL direction"
grep -q 'dir="ltr"' "$TMP_DIR/en_home.body" &&
  pass "/en renders LTR" || fail "/en missing LTR direction"

for locale in ar en; do
  for policy in privacy terms copyright safety; do
    expect_status "/$locale/$policy" "${locale}_${policy}" "200"
  done
done

expect_status "/ar/login" "login" "200"
expect_status "/ar/register" "register" "200"

# 2. Security headers + CSP nonce -------------------------------------------

home_headers="$TMP_DIR/ar_home.headers"
csp_count="$(grep -ci '^content-security-policy:' "$home_headers" || true)"
if [ "$csp_count" = "1" ]; then
  pass "exactly one Content-Security-Policy header"
else
  fail "expected 1 CSP header, found $csp_count"
fi

csp="$(header_value "ar_home" "Content-Security-Policy")"
for directive in "default-src 'self'" "strict-dynamic" "frame-ancestors 'none'" "object-src 'none'" "frame-src https://www.youtube-nocookie.com https://player.vimeo.com"; do
  if printf '%s' "$csp" | grep -Fq "$directive"; then
    pass "CSP includes: $directive"
  else
    fail "CSP missing: $directive"
  fi
done

nonce="$(printf '%s' "$csp" | grep -Eo "'nonce-[^']+'" | head -n 1 | sed -E "s/^'nonce-//;s/'$//")"
if [ -n "$nonce" ] && grep -Fq "nonce=\"$nonce\"" "$TMP_DIR/ar_home.body"; then
  pass "HTML includes CSP nonce"
elif [ -n "$nonce" ] && grep -Fq "nonce=$nonce" "$TMP_DIR/ar_home.body"; then
  pass "HTML includes CSP nonce"
else
  fail "HTML does not include the CSP nonce"
fi

for pair in \
  "x-content-type-options|nosniff" \
  "referrer-policy|strict-origin-when-cross-origin" \
  "x-frame-options|DENY" \
  "x-dns-prefetch-control|off" \
  "x-permitted-cross-domain-policies|none" \
  "cross-origin-opener-policy|same-origin"; do
  header="${pair%%|*}"
  expected="$(printf '%s' "${pair#*|}" | tr '[:upper:]' '[:lower:]')"
  actual="$(header_value "ar_home" "$header" | tr '[:upper:]' '[:lower:]')"
  if [ "$actual" = "$expected" ]; then
    pass "header $header = $expected"
  else
    fail "header $header expected $expected, got '${actual}'"
  fi
done

if printf '%s' "$BASE_URL" | grep -q '^https://'; then
  hsts="$(header_value "ar_home" "Strict-Transport-Security")"
  if [ -n "$hsts" ]; then
    pass "HSTS header present on HTTPS"
  else
    fail "Strict-Transport-Security header missing on HTTPS"
  fi
fi

if [ -f "$TMP_DIR/login.headers" ]; then
  login_csp="$(header_value "login" "Content-Security-Policy")"
  [ -n "$login_csp" ] &&
    pass "/ar/login receives CSP header" ||
    fail "/ar/login missing CSP header"
fi

# 3. Discovery routes --------------------------------------------------------

expect_status "/robots.txt" "robots" "200"
if grep -q 'Sitemap:' "$TMP_DIR/robots.body" &&
  grep -q '/ar/admin' "$TMP_DIR/robots.body"; then
  pass "robots.txt declares sitemap and disallows private routes"
else
  fail "robots.txt content is incomplete"
fi

expect_status "/sitemap.xml" "sitemap" "200"
if grep -q '/ar/privacy' "$TMP_DIR/sitemap.body" &&
  grep -q '/en/terms' "$TMP_DIR/sitemap.body"; then
  pass "sitemap includes localized policy pages"
else
  fail "sitemap missing localized policy pages"
fi

# 4. Health endpoint ---------------------------------------------------------

health_code="$(fetch "/api/health" "health")"
if [ "$health_code" = "200" ] && grep -q '"status":"ok"' "$TMP_DIR/health.body"; then
  HEALTH_OK=1
  pass "/api/health -> 200 ok"
elif [ "$health_code" = "503" ] && [ "$ALLOW_DEGRADED" = "1" ]; then
  warn "/api/health -> 503 (degraded allowed by SMOKE_ALLOW_DEGRADED=1)"
  pass "/api/health reachable (degraded)"
else
  fail "/api/health expected 200 ok, got $health_code $(cat "$TMP_DIR/health.body" 2>/dev/null || true)"
fi
cache_control="$(header_value "health" "Cache-Control")"
if printf '%s' "$cache_control" | grep -Fq "no-store"; then
  pass "/api/health is not cacheable"
else
  fail "/api/health missing Cache-Control: no-store"
fi

# 5. Protected routes redirect to login when auth is configured -------------

if [ "$HEALTH_OK" = "1" ]; then
  for path in "/ar/admin" "/en/settings" "/ar/bookmarks"; do
    name="guard_$(echo "$path" | tr '/' '_')"
    code="$(fetch "$path" "$name")"
    location="$(header_value "$name" "Location")"
    if printf '%s' "$code" | grep -Eq '^(302|303|307|308)$' &&
      printf '%s' "$location" | grep -Fq "/login"; then
      pass "$path redirects unauthenticated users to login"
    else
      fail "$path expected login redirect, got $code $location"
    fi
  done
else
  warn "Skipping auth guard checks because Supabase is not configured/healthy"
fi

echo
echo "Smoke test summary: $PASS passed, $FAIL failed"
if [ "$FAIL" -gt 0 ]; then
  exit 1
fi
