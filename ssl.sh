#!/usr/bin/env bash
# Turns on HTTPS with a free Let's Encrypt certificate:   bash ssl.sh
# Run it after setup.sh, once the domain points to this server.
set -euo pipefail

APP_DIR="${APP_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)}"
# shellcheck source=scripts/vps-common.sh
source "$APP_DIR/scripts/vps-common.sh"

main() {
  $SUDO test -f "/etc/nginx/sites-available/${SERVICE_NAME}" || fail "Run 'bash setup.sh' first."

  getent hosts "$DOMAIN" >/dev/null || fail "${DOMAIN} does not point to any server yet. Add an A record for it to this server's IP address, wait a few minutes, then run 'bash ssl.sh' again."

  local names=(-d "$DOMAIN")
  if getent hosts "www.${DOMAIN}" >/dev/null; then
    names+=(-d "www.${DOMAIN}")
  else
    echo "Note: www.${DOMAIN} has no DNS record, so the certificate will cover ${DOMAIN} only."
  fi

  say "Requesting the SSL certificate for ${DOMAIN}..."
  $SUDO certbot --nginx "${names[@]}" \
    --non-interactive --agree-tos -m "$EMAIL" \
    --redirect --keep-until-expiring --expand

  say "Enabling automatic renewal..."
  $SUDO systemctl enable --now certbot.timer 2>/dev/null \
    || $SUDO systemctl enable --now snap.certbot.renew.timer 2>/dev/null \
    || echo "Note: no renewal timer was found; run 'sudo certbot renew' from cron."
  $SUDO certbot renew --dry-run || echo "Note: the renewal test did not pass; the certificate itself is installed."

  say "HTTPS is now active: https://${DOMAIN}"
}

main "$@"
