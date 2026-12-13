#!/usr/bin/env bash
# Removes the workspace container (found by resource id, or by instance id when create never returned).
set -euo pipefail
source "$(dirname "$0")/lib.sh"
payload="$(cat)"
name="$(node -e 'const d=JSON.parse(process.argv[1]); process.stdout.write(d.recipeResult?.userData?.resourceId ?? "")' "$payload")"
if [[ -z "$name" ]]; then
  id="$(node -e 'const d=JSON.parse(process.argv[1]); process.stdout.write(d.instanceId ?? process.env.ORCA_VM_INSTANCE_ID ?? "")' "$payload")"
  [[ -n "$id" ]] || { log "No resource or instance id in lifecycle payload"; exit 1; }
  name="$(container_name "$id")"
fi
port="$(published_port "$name" 2>/dev/null || true)"
docker rm -f "$name" >/dev/null 2>&1 || true
[[ -n "$port" ]] && ssh-keygen -R "[127.0.0.1]:$port" >/dev/null 2>&1 || true
