#!/usr/bin/env bash
# Run by hand in your own terminal (interactive): logs Claude Code in once inside a container started from
# the base image, then commits it as the local auth image. That image holds your Claude login: keep it on
# this machine only (never docker push it).
set -euo pipefail
source "$(dirname "$0")/lib.sh"
base="$(env_value GRADEAR_BASE_IMAGE baseImage gradear-orca-base:1)"
auth="$(env_value GRADEAR_AUTH_IMAGE authImage gradear-orca-auth:1)"
name="gradear-orca-auth-login"
docker rm -f "$name" >/dev/null 2>&1 || true
log "Starting a login container. Inside it Claude Code opens: type /login, follow the link, then /exit."
docker run -it --name "$name" --entrypoint bash "$base" -lc 'su - agent -c claude'
if ! docker run --rm --entrypoint bash "$(docker commit "$name" "$auth-check" )" -lc 'su - agent -c "test -s ~/.claude/.credentials.json"'; then
  docker rm -f "$name" >/dev/null; docker rmi "$auth-check" >/dev/null 2>&1 || true
  log "Claude Code does not look logged in: nothing was committed."; exit 1
fi
docker rmi "$auth-check" >/dev/null 2>&1 || true
docker commit --change='ENTRYPOINT ["/usr/local/bin/orca-docker-ssh-entrypoint"]' "$name" "$auth" >&2
docker rm -f "$name" >/dev/null
printf '{"authImage":"%s"}\n' "$auth"
