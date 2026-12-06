#!/usr/bin/env bash
# Shared settings and helpers for setup.sh, ssl.sh and update.sh.
# Not meant to be run directly.

SERVICE_NAME="bazarshare"
CONFIG_DIR="${CONFIG_DIR:-/etc/${SERVICE_NAME}}"
DEPLOY_CONF="${CONFIG_DIR}/deploy.conf" # domain, email, port (remembered between runs)
ENV_FILE="${CONFIG_DIR}/app.env"        # private values such as the database address

if [ "$(id -u)" -eq 0 ]; then SUDO=""; else SUDO="sudo"; fi

# Values given on the command line win; otherwise reuse what setup.sh saved.
_cli_domain="${DOMAIN:-}"
_cli_email="${EMAIL:-}"
_cli_port="${PORT:-}"
if $SUDO test -r "$DEPLOY_CONF" 2>/dev/null; then
  # shellcheck disable=SC1090
  source <($SUDO cat "$DEPLOY_CONF")
fi
DOMAIN="${_cli_domain:-${DOMAIN:-bazarshare.com}}"
EMAIL="${_cli_email:-${EMAIL:-xlmonzurulislam@gmail.com}}"
PORT="${_cli_port:-${PORT:-3000}}"

export PATH="$HOME/.bun/bin:$PATH"

say() { printf '\n==> %s\n' "$*"; }
fail() { printf '\nERROR: %s\n' "$*" >&2; exit 1; }

save_deploy_conf() {
  $SUDO mkdir -p "$CONFIG_DIR"
  printf 'DOMAIN=%q\nEMAIL=%q\nPORT=%q\n' "$DOMAIN" "$EMAIL" "$PORT" | $SUDO tee "$DEPLOY_CONF" >/dev/null
}

# The build needs roughly 2 GB of memory; small servers get a swap file once.
ensure_swap() {
  local mem_mb swap_mb
  mem_mb=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
  swap_mb=$(awk '/SwapTotal/ {print int($2/1024)}' /proc/meminfo)
  if [ "$mem_mb" -lt 2500 ] && [ "$swap_mb" -lt 1000 ] && [ ! -e /swapfile ]; then
    say "Small server detected (${mem_mb} MB RAM): adding a 2 GB swap file..."
    $SUDO fallocate -l 2G /swapfile || $SUDO dd if=/dev/zero of=/swapfile bs=1M count=2048 status=none
    $SUDO chmod 600 /swapfile
    $SUDO mkswap /swapfile >/dev/null
    $SUDO swapon /swapfile
    grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' | $SUDO tee -a /etc/fstab >/dev/null
  fi
}

ensure_node() {
  local major=0
  if command -v node >/dev/null 2>&1; then
    major=$(node -p 'process.versions.node.split(".")[0]')
  fi
  if [ "$major" -lt 22 ]; then
    say "Installing Node.js 22..."
    curl -fsSL https://deb.nodesource.com/setup_22.x | $SUDO bash -
    $SUDO apt-get install -y nodejs
  fi
}

ensure_bun() {
  if ! command -v bun >/dev/null 2>&1; then
    say "Installing Bun..."
    curl -fsSL https://bun.sh/install | bash
    export PATH="$HOME/.bun/bin:$PATH"
  fi
  command -v bun >/dev/null 2>&1 || fail "Bun could not be installed."
}

# Builds a standalone Node server into .output/. If the build fails, the
# previous build is put back so the running site keeps working.
build_app() {
  cd "$APP_DIR" || fail "Cannot open ${APP_DIR}."
  say "Installing dependencies..."
  bun install --frozen-lockfile || bun install

  say "Building Bazar Share..."
  rm -rf .output.prev
  if [ -d .output ]; then cp -a .output .output.prev; fi
  if ! NITRO_PRESET=node-server bun run build || [ ! -f .output/server/index.mjs ]; then
    if [ -d .output.prev ]; then rm -rf .output; mv .output.prev .output; fi
    fail "The build failed. The previous version of the site was left in place."
  fi
  rm -rf .output.prev
}

wait_for_app() {
  say "Waiting for the site to answer on port ${PORT}..."
  local i
  for i in $(seq 1 30); do
    if curl -fsS -o /dev/null "http://127.0.0.1:${PORT}/"; then
      echo "Site is answering."
      return 0
    fi
    sleep 1
  done
  $SUDO journalctl -u "$SERVICE_NAME" -n 40 --no-pager || true
  fail "The site did not start. The last log lines are shown above."
}
