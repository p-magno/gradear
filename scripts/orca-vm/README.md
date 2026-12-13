# Orca per-workspace Docker environment

Each Orca workspace of Gradear gets its own local container (ADR 0020): `node:26-bookworm-slim`, git, sshd and
Claude Code, reached over SSH on `127.0.0.1` only, as the non-root user `agent`.

1. **Base image** (no credentials): `bash scripts/orca-vm/docker-base.sh`
2. **Claude Code login, once, by hand** (interactive): `bash scripts/orca-vm/docker-auth.sh` — Claude Code opens
   inside a container; type `/login`, follow the link, then `/exit`. The result is the local image
   `gradear-orca-auth:1`, which holds the login: **keep it on this machine, never `docker push` it.**
3. **Use it:** pick "Local Docker (Node 26 + Claude Code)" when creating a workspace in Orca. Check with
   `orca vm recipe doctor gradear-docker` (add `--provision` for a live create-and-destroy test).

Inside a workspace, install the project and the browser with `npm ci && npx playwright install chromium`.

The SSH key Orca uses is generated on first run in `scripts/orca-vm/.ssh/` (ignored by git); each container
generates its own host key, recorded in `~/.ssh/known_hosts` for `[127.0.0.1]:<port>` only.
