#!/usr/bin/env bash
# Run by hand: builds the base image (no credentials inside).
set -euo pipefail
source "$(dirname "$0")/lib.sh"
image="$(env_value GRADEAR_BASE_IMAGE baseImage gradear-orca-base:1)"
log "building $image"
docker build -t "$image" "$ORCA_VM_DIR" >&2
printf '{"baseImage":"%s"}\n' "$image"
