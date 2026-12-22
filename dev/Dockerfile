# Local development image: the repo's toolchain plus Claude Code. Never deployed.
# The repo itself is bind-mounted, not copied — see compose.yaml.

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
  && apt-get install -y --no-install-recommends gh jq less nano python3-pip python3-yaml ripgrep unzip \
  && rm -rf /var/lib/apt/lists/* \
  && pip install --no-cache-dir --break-system-packages 'ruff<0.16'

# On a Linux host, bind-mounted files keep their real owner, so the container
# user must share your uid/gid. Docker Desktop maps ownership itself.
ARG DEV_UID=1000
ARG DEV_GID=1000
RUN groupmod -o -g "$DEV_GID" node \
  && usermod -o -u "$DEV_UID" -g "$DEV_GID" -s /bin/bash node \
  && install -d -o node -g node /state /workspace \
  && chown -R node:node /home/node \
  # The mount's owner can still differ from ours; git refuses to run without this.
  && git config --system --add safe.directory /workspace/mono

USER node

RUN curl -fsSL https://claude.ai/install.sh | bash

# Everything worth keeping across rebuilds is pointed at the /state volume.
ENV PATH=/workspace/mono/dev/bin:/home/node/.local/bin:$PATH \
  CLAUDE_CONFIG_DIR=/state/claude \
  GH_CONFIG_DIR=/state/gh \
  GIT_CONFIG_GLOBAL=/state/gitconfig \
  HISTFILE=/state/bash_history \
  npm_config_cache=/state/npm \
  EDITOR=nano

WORKDIR /workspace/mono
CMD ["sleep", "infinity"]
