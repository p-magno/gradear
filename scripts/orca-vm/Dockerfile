# Orca per-workspace dev container for Gradear (ADR 0020): Node 26 (ADR 0019), git, sshd and Claude Code.
# Versions are pinned (Playwright = the project's, Claude Code = tested) and package scripts are skipped,
# except Claude Code's own install.cjs, run explicitly.
# Never put keys, tokens or agent credentials here: the SSH public key arrives at run time and the Claude Code
# login lives only in a locally committed auth image (docker-auth.sh), never pushed.
FROM node:26-bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends git openssh-server ca-certificates curl \
 && rm -rf /var/lib/apt/lists/* \
 && npm install --global --ignore-scripts playwright@1.66.0 \
 && playwright install-deps chromium \
 && npm uninstall --global playwright \
 && npm install --global --ignore-scripts @anthropic-ai/claude-code@2.1.346 \
 && node "$(npm root --global)/@anthropic-ai/claude-code/install.cjs" \
 && useradd --create-home --shell /bin/bash agent \
 && mkdir -p /run/sshd /home/agent/.ssh /home/agent/gradear \
 && chown -R agent:agent /home/agent \
 && rm -f /etc/ssh/ssh_host_*

COPY sshd_config /etc/ssh/sshd_config.d/orca.conf
COPY entrypoint.sh /usr/local/bin/orca-docker-ssh-entrypoint
RUN chmod 755 /usr/local/bin/orca-docker-ssh-entrypoint

ENTRYPOINT ["/usr/local/bin/orca-docker-ssh-entrypoint"]
