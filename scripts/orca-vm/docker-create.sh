#!/usr/bin/env bash
# Orca create: one container per workspace, SSH on 127.0.0.1 only. Prints one recipe-result JSON.
set -euo pipefail
source "$(dirname "$0")/lib.sh"
image="$(env_value GRADEAR_ORCA_IMAGE authImage gradear-orca-auth:1)"
docker image inspect "$image" >/dev/null 2>&1 || { log "image $image not found: run docker-base.sh, then docker-auth.sh"; exit 1; }
ensure_key
name="$(container_name)"
if ! docker inspect "$name" >/dev/null 2>&1; then
  docker run -d --name "$name" --label orca.recipe=gradear-docker -p 127.0.0.1::22 \
    -e ORCA_SSH_PUBLIC_KEY="$(cat "$(key_file).pub")" "$image" >/dev/null
fi
docker start "$name" >/dev/null
port=""; for i in $(seq 1 30); do port="$(published_port "$name")"; [[ -n "$port" ]] && break; sleep 1; done
[[ -n "$port" ]] || { log "no published SSH port for $name"; exit 1; }
for i in $(seq 1 30); do docker exec "$name" test -f /etc/ssh/ssh_host_ed25519_key.pub && break; sleep 1; done
record_host_key "$name" "$port"
wait_ssh "$name" "$port"
emit_result "$name" "$port"
