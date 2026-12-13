#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/lib.sh"
payload="$(cat)"
name="$(node -e 'const d=JSON.parse(process.argv[1]); process.stdout.write(d.recipeResult?.userData?.resourceId ?? "")' "$payload")"
[[ -n "$name" ]] || { log "No resource id in lifecycle payload"; exit 1; }
docker stop "$name" >/dev/null
