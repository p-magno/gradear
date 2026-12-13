# 0020. Orca dev container built from the official Node image

- **Date:** 2026-12-12
- **Status:** Accepted

The Orca per-workspace dev container starts from `node:26-bookworm-slim`, adds git, sshd and Claude Code, and installs Chromium through the project's own Playwright version when a workspace starts.

**Owner's reason:** Node matches CI (ADR 0019) and the browser always matches the Playwright version in the lockfile, so nobody has to remember to bump an image on every Playwright update.

## Considered Options
- The official Playwright image (fewer steps, but its version must track the lockfile and it brings its own Node).
- Microsoft's TypeScript dev container image (bigger, built around VS Code).
