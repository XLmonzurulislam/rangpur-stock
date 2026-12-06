#!/usr/bin/env bash
# Updates the site to the latest code:   bash update.sh
set -euo pipefail

APP_DIR="${APP_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)}"
# shellcheck source=scripts/vps-common.sh
source "$APP_DIR/scripts/vps-common.sh"

main() {
  cd "$APP_DIR"
  $SUDO test -f "/etc/systemd/system/${SERVICE_NAME}.service" || fail "Run 'bash setup.sh' first."

  say "Downloading the latest Bazar Share code..."
  if [ -n "$(git status --porcelain)" ]; then
    echo "Files were changed on this server; setting those changes aside (git stash) so the update can continue."
    git -c user.name="Bazar Share update" -c user.email="update@localhost" \
      stash push -m "update.sh $(date -u +%Y-%m-%dT%H:%M:%SZ)" >/dev/null
  fi
  git pull --ff-only

  ensure_bun
  build_app

  say "Restarting ${SERVICE_NAME}..."
  $SUDO systemctl restart "$SERVICE_NAME"
  wait_for_app

  say "Bazar Share updated successfully."
}

# The whole file is read before anything runs, so updating this script mid-run is safe.
main "$@"
