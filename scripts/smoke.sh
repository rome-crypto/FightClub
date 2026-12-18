#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
base=http://127.0.0.1:8080
curl -fsS --retry 20 --retry-delay 3 --retry-all-errors --max-time 5 "$base/health" >/dev/null
code=$(curl -sS -o /dev/null -w '%{http_code}' "$base/api/fights")
[ "$code" = 401 ] || { echo "Expected 401, got $code"; exit 1; }
password=$(sed -n 's/^ADMIN_PASSWORD=//p' .env)
token=$(printf '%s' "$password" | jq -Rs '{email:"admin@fightclub.com", password:.}' |
    curl -fsS -H 'Content-Type: application/json' --data-binary @- "$base/api/auth/login" |
    jq -er '.accessToken | strings | select(length > 0)')
printf 'Authorization: Bearer %s\n' "$token" |
    curl -fsS -H @- "$base/api/fights" | jq -e 'type == "object"' >/dev/null
echo "Health, anonymous access, login and authenticated listing passed."
