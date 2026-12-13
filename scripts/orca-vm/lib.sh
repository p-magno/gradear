#!/usr/bin/env bash
# Shared helpers: stdout is reserved for each script's final JSON; progress goes to stderr.
ORCA_VM_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STATE="$ORCA_VM_DIR/docker-state.json"
log() { printf '%s\n' "$*" >&2; }
json_value() { node -e 'const s=require(process.argv[1]); const v=s[process.argv[2]]; process.stdout.write(v==null?"":String(v))' "$STATE" "$1"; }
env_value() { local name="$1" key="$2" fallback="${3:-}"; local v="${!name:-}"; [[ -n "$v" ]] || v="$(json_value "$key")"; printf '%s' "${v:-$fallback}"; }
key_file() { printf '%s' "$ORCA_VM_DIR/.ssh/id_ed25519"; }
ensure_key() {
  local k; k="$(key_file)"
  if [[ ! -f "$k" ]]; then mkdir -p "$(dirname "$k")"; chmod 700 "$(dirname "$k")"; ssh-keygen -q -t ed25519 -N '' -C orca-gradear -f "$k"; fi
}
container_name() { local id="${1:-${ORCA_VM_INSTANCE_ID:-local}}"; printf 'orca-gradear-%s' "$(printf '%s' "$id" | tr -c 'a-zA-Z0-9_.-' '-' | cut -c1-40)"; }
published_port() { docker port "$1" 22/tcp | sed -n 's/^127\.0\.0\.1:\([0-9]*\)$/\1/p' | head -1; }
record_host_key() {
  # Trust the container's host key read through local docker exec, recorded for [127.0.0.1]:<port> only.
  local name="$1" port="$2" kh="$HOME/.ssh/known_hosts" key
  key="$(docker exec "$name" cat /etc/ssh/ssh_host_ed25519_key.pub | awk '{print $1" "$2}')"
  mkdir -p "$HOME/.ssh"; touch "$kh"
  ssh-keygen -R "[127.0.0.1]:$port" -f "$kh" >/dev/null 2>&1 || true
  printf '[127.0.0.1]:%s %s\n' "$port" "$key" >> "$kh"
}
wait_ssh() {
  local name="$1" port="$2" i
  for i in $(seq 1 60); do
    if ssh -i "$(key_file)" -p "$port" -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o BatchMode=yes -o ConnectTimeout=2 agent@127.0.0.1 true 2>/dev/null; then return 0; fi
    sleep 1
  done
  log "sshd did not answer on 127.0.0.1:$port"; docker logs "$name" >&2 || true; return 1
}
emit_result() {
  local name="$1" port="$2" root; root="$(env_value GRADEAR_PROJECT_ROOT projectRoot /home/agent/gradear)"
  node -e '
    const [name, port, root, key] = process.argv.slice(1);
    process.stdout.write(JSON.stringify({ schemaVersion: 1,
      connection: { type: "ssh", projectRoot: root,
        target: { label: name, host: "127.0.0.1", port: Number(port), username: "agent", identityFile: key, identitiesOnly: true } },
      userData: { provider: "docker", resourceId: name } }));' "$name" "$port" "$root" "$(key_file)"
}
