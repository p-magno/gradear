#!/usr/bin/env bash
# Generates this container's own SSH host keys on first start, installs the public key Orca passes in
# ORCA_SSH_PUBLIC_KEY, then runs sshd in the foreground.
set -euo pipefail
[[ -f /etc/ssh/ssh_host_ed25519_key ]] || ssh-keygen -A >/dev/null
if [[ -n "${ORCA_SSH_PUBLIC_KEY:-}" ]]; then
  printf '%s\n' "$ORCA_SSH_PUBLIC_KEY" > /home/agent/.ssh/authorized_keys
  chown agent:agent /home/agent/.ssh/authorized_keys
  chmod 600 /home/agent/.ssh/authorized_keys
fi
chmod 700 /home/agent/.ssh
exec /usr/sbin/sshd -D -e
