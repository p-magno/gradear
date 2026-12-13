#!/usr/bin/env bash
# Restarts the container and re-emits the recipe JSON: the published port may change.
set -euo pipefail
source "$(dirname "$0")/lib.sh"
payload="$(cat)"
name="$(node -e 'const d=JSON.parse(process.argv[1]); process.stdout.write(d.recipeResult?.userData?.resourceId ?? "")' "$payload")"
[[ -n "$name" ]] || { log "No resource id in lifecycle payload"; exit 1; }
docker start "$name" >/dev/null
port=""; for i in $(seq 1 30); do port="$(published_port "$name")"; [[ -n "$port" ]] && break; sleep 1; done
[[ -n "$port" ]] || { log "no published SSH port for $name"; exit 1; }
record_host_key "$name" "$port"
wait_ssh "$name" "$port"
emit_result "$name" "$port"
