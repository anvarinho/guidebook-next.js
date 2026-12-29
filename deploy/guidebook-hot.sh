#!/bin/bash
# Use ordinary anonymous requests so Next retains control over freshness.
set -eu
exec 9<"$0"
flock -n 9 || exit 0
case "$(systemctl show -p ActiveState --value guidebook-warm-cache.service)" in
    active|activating|reloading) exit 0 ;;
esac
for page in en/places/bishkek-city en/places/karkyra-river en/places/tosor-village en/articles/what-is-a-tunduk en en/places en/tours en/articles; do
    curl -fsS --max-time 8 --resolve central-asia.live:443:127.0.0.1 \
        -A guidebook-cache-warmer -o /dev/null "https://central-asia.live/$page"
    sleep 3
done
