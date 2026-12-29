#!/bin/bash
# Warm the nginx edge cache: every page in the sitemaps (all languages) and each page's hero image.
# Run nightly and after every frontend (re)start by guidebook-warm-cache.service.
# A cached-but-expired page answers STALE at once and nginx refreshes it in the background,
# so one pass also brings every page up to date after a deploy.
# Requests come from 127.0.0.1 with this User-Agent, which nginx leaves out of the access log
# (map $guidebook_log in conf.d/guidebook-observability.conf), so they never reach the stats.
# Pacing: every page it touches makes Next.js render it (now or as a background refresh), and each
# render makes several Rust API calls from 127.0.0.1. The API allows 300 requests/min per IP, shared
# by all server-side rendering, so the warm-up must leave most of that budget to real traffic:
# one page per PAGE_DELAY seconds, and a pause after any server error.
# Usage: guidebook-warm-cache.sh [max-pages]
set -u
LIMIT=${1:-100000}
HOST=central-asia.live
UA=guidebook-cache-warmer
CURL=(curl -s --resolve $HOST:443:127.0.0.1 --max-time 60 -A "$UA")
IMG_ACCEPT="image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8"
PAGE_DELAY=1.5                     # ~40 pages/min: roughly 160 API calls/min at most, 140+ left for visitors
BACKOFF=30                         # seconds to pause after a 5xx

# After a restart Next.js needs a few seconds before it answers.
for _ in $(seq 90); do
  [ "$("${CURL[@]}" -o /dev/null -w '%{http_code}' --max-time 5 https://$HOST/en)" = 200 ] && break
  sleep 2
done || true
if [ "$("${CURL[@]}" -o /dev/null -w '%{http_code}' --max-time 10 https://$HOST/en)" != 200 ]; then
  echo "frontend not answering; nothing warmed" >&2; exit 1
fi

# The frontend can answer before its sitemap data is ready after boot.
for attempt in {1..10}; do
  mapfile -t maps < <("${CURL[@]}" --fail --max-time 10 https://$HOST/sitemap.xml | grep -oE '<loc>[^<]+</loc>' | sed 's/<[^>]*>//g')
  urls=()
  for m in "${maps[@]}"; do
    mapfile -t -O "${#urls[@]}" urls < <("${CURL[@]}" --fail --max-time 10 "$m" | grep -oE '<loc>[^<]+</loc>' | sed 's/<[^>]*>//g')
  done
  [ ${#urls[@]} -gt 0 ] && break
  echo "Sitemap has no page URLs yet (attempt $attempt/10)" >&2
  [ "$attempt" -lt 10 ] && sleep 15
done
[ ${#urls[@]} -gt 0 ] || { echo "no URLs in the sitemaps after retries; nothing warmed" >&2; exit 1; }

declare -A status images_done
pages=0; images=0; errors=0; start=$(date +%s)
for u in "${urls[@]}"; do
  [ $pages -ge $LIMIT ] && break
  out=$("${CURL[@]}" -H 'Accept-Encoding: identity' -H 'Accept: text/html' -w '\n%{http_code} %header{x-edge-cache}' "$u")
  read -r code cache <<<"${out##*$'\n'}"
  pages=$((pages+1)); status[${cache:-none}]=$(( ${status[${cache:-none}]:-0} + 1 ))
  if [ "$code" != 200 ]; then
    errors=$((errors+1)); echo "HTTP $code $u" >&2
    [ "${code:0:1}" = 5 ] && sleep $BACKOFF
  fi
  # Use the actual responsive candidates, including the page's quality.
  if [ "$code" = 200 ]; then
    while read -r img; do
      [ -n "$img" ] || continue
      [ -z "${images_done[$img]:-}" ] || continue
      images_done[$img]=1
      "${CURL[@]}" --globoff --max-time 8 --fail -o /dev/null -H "Accept: $IMG_ACCEPT" "https://$HOST$img" && images=$((images+1))
      sleep 0.1
    done < <(printf '%s' "$out" | grep -oE '<link rel="preload" as="image" imageSrcSet="[^"]+' | head -1 | sed 's/\&amp;/\&/g' | grep -oE '/_next/image[?]url=(https%3A%2F%2Fcentral-asia[.]live)?%2Fuploads%2F[A-Za-z0-9%._-]+&w=(750|828|1080|1200|1920)&q=(60|75)\b')
  fi
  sleep $PAGE_DELAY
done
summary=$(for k in "${!status[@]}"; do printf '%s=%s ' "$k" "${status[$k]}"; done)
echo "warmed $pages pages ($summary) and $images images in $(( $(date +%s) - start ))s; $errors non-200"
