# Local development image: the repo's toolchain plus Claude Code. Never deployed.
# VS Code supplies the repo itself — see .devcontainer/devcontainer.json.

# Same Node major as the apps' production Dockerfiles; Debian rather than Alpine
# because Claude Code and its tools are happier on glibc.
FROM node:20-bookworm

# ruff is held below 0.16, whose wider default rules flag existing infra/ code.
RUN mkdir -p -m 755 /etc/apt/keyrings \
  && curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg \
    -o /etc/apt/keyrings/githubcli.gpg \
  && chmod go+r /etc/apt/keyrings/githubcli.gpg \
  && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli.gpg] https://cli.github.com/packages stable main" \
    > /etc/apt/sources.list.d/github-cli.list \
  && apt-get update \
  && apt-get install -y --no-install-recommends gh jq less nano python3-pip python3-yaml ripgrep sudo unzip \
  && rm -rf /var/lib/apt/lists/* \
  && pip install --no-cache-dir --break-system-packages 'ruff<0.16'

RUN usermod -s /bin/bash node \
  && echo "node ALL=(ALL) NOPASSWD:ALL" > /etc/sudoers.d/node \
  && install -d -o node -g node /state /pb_data /router \
  # The clone's owner can differ from ours; git refuses to run without this.
  && git config --system --add safe.directory '*'

USER node

RUN curl -fsSL https://claude.ai/install.sh | bash

# Logins and caches live in the shared /state volume. Git config stays in the
# home directory, where VS Code copies the host's.
ENV PATH=/home/node/.local/bin:$PATH \
  CLAUDE_CONFIG_DIR=/state/claude \
  GH_CONFIG_DIR=/state/gh \
  HISTFILE=/state/bash_history \
  npm_config_cache=/state/npm \
  EDITOR=nano
