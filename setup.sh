#!/usr/bin/env bash
# First-time install on a fresh Ubuntu/Debian VPS:   bash setup.sh
# Safe to run again: it asks for the domain, emails and database address,
# showing the saved values so Enter keeps them.
set -euo pipefail

APP_DIR="${APP_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)}"
# shellcheck source=scripts/vps-common.sh
source "$APP_DIR/scripts/vps-common.sh"

can_ask() { [ -z "${NONINTERACTIVE:-}" ] && { : </dev/tty; } 2>/dev/null; }

# ask "Question" "current value"  -> prints the answer (Enter keeps the current value)
ask() {
  local answer=""
  if can_ask; then
    if [ -n "$2" ]; then read -rp "$1 [$2]: " answer </dev/tty; else read -rp "$1: " answer </dev/tty; fi
  fi
  printf '%s' "${answer:-$2}"
}

saved_value() {
  if $SUDO test -f "$ENV_FILE"; then
    $SUDO sed -n "s/^$1='\(.*\)'\$/\1/p" "$ENV_FILE" | head -n 1
  fi
}

# Asked on every run: press Enter to keep a value, or type a new one to change it.
configure() {
  local uri db_name admin_email email_encryption_key new_uri=""
  uri="${MONGODB_URI:-$(saved_value MONGODB_URI)}"
  db_name="${MONGODB_DB_NAME:-$(saved_value MONGODB_DB_NAME)}"
  admin_email="${MONGODB_ADMIN_EMAIL:-$(saved_value MONGODB_ADMIN_EMAIL)}"
  email_encryption_key="${EMAIL_SETTINGS_ENCRYPTION_KEY:-$(saved_value EMAIL_SETTINGS_ENCRYPTION_KEY)}"
  if [ -z "$email_encryption_key" ]; then
    email_encryption_key="$(head -c 48 /dev/urandom | base64 | tr -d '\n')"
  fi

  if can_ask; then
    echo
    echo "Bazar Share settings. Press Enter to keep the value shown in [brackets]."
    echo "To change any of these later, just run 'bash setup.sh' again."
    echo
  fi

  DOMAIN="$(ask "Domain name (without www)" "$DOMAIN")"
  DOMAIN="$(printf '%s' "$DOMAIN" | tr '[:upper:]' '[:lower:]' | sed -E 's#^https?://##; s#/.*$##; s#^www\.##')"
  [[ "$DOMAIN" =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$ ]] \
    || fail "'${DOMAIN}' is not a valid domain name. Run 'bash setup.sh' again."

  EMAIL="$(ask "Email for SSL certificate notices" "$EMAIL")"
  [[ "$EMAIL" =~ ^[^@[:space:]\']+@[^@[:space:]\']+\.[^@[:space:]\']+$ ]] \
    || fail "'${EMAIL}' is not a valid email address. Run 'bash setup.sh' again."

  admin_email="$(ask "Admin email (the account that signs up with it becomes admin; optional)" "$admin_email")"
  admin_email="$(printf '%s' "$admin_email" | tr '[:upper:]' '[:lower:]')"
  if [ -n "$admin_email" ]; then
    [[ "$admin_email" =~ ^[^@[:space:]\']+@[^@[:space:]\']+\.[^@[:space:]\']+$ ]] \
      || fail "'${admin_email}' is not a valid email address. Run 'bash setup.sh' again."
  fi

  if can_ask; then
    if [ -n "$uri" ]; then
      read -rsp "MongoDB address (already saved, hidden; Enter keeps it, or paste a new one): " new_uri </dev/tty
    else
      read -rsp "MongoDB address (starts with mongodb+srv:// ; typing stays hidden): " new_uri </dev/tty
    fi
    echo
  fi
  uri="${new_uri:-$uri}"
  case "$uri" in
    mongodb://*|mongodb+srv://*) ;;
    *) fail "A MongoDB address starting with mongodb+srv:// or mongodb:// is required. Run 'bash setup.sh' again." ;;
  esac
  case "$uri$db_name" in
    *"'"*|*$'\n'*) fail "The MongoDB address contains a quote or line break and cannot be saved." ;;
  esac

  save_deploy_conf
  {
    printf "MONGODB_URI='%s'\n" "$uri"
    if [ -n "$db_name" ]; then printf "MONGODB_DB_NAME='%s'\n" "$db_name"; fi
    if [ -n "$admin_email" ]; then printf "MONGODB_ADMIN_EMAIL='%s'\n" "$admin_email"; fi
  } | $SUDO tee "$ENV_FILE" >/dev/null
  $SUDO chown root:root "$ENV_FILE"
  $SUDO chmod 600 "$ENV_FILE"
}

write_service() {
  say "Configuring the ${SERVICE_NAME} service..."
  local run_user
  run_user="$(id -un)"
  $SUDO tee "/etc/systemd/system/${SERVICE_NAME}.service" >/dev/null <<UNIT
[Unit]
Description=Bazar Share Web Platform
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=${run_user}
WorkingDirectory=${APP_DIR}
Environment=NODE_ENV=production
Environment=HOST=127.0.0.1
Environment=PORT=${PORT}
EnvironmentFile=${ENV_FILE}
ExecStart=$(command -v node) ${APP_DIR}/.output/server/index.mjs
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT
  $SUDO systemctl daemon-reload
  $SUDO systemctl enable "$SERVICE_NAME" >/dev/null
  $SUDO systemctl restart "$SERVICE_NAME"
}

write_nginx() {
  local site="/etc/nginx/sites-available/${SERVICE_NAME}"
  if $SUDO test -f "$site" && $SUDO grep -q 'ssl_certificate' "$site" \
    && $SUDO grep -qF "server_name ${DOMAIN} " "$site" && $SUDO grep -qF "127.0.0.1:${PORT};" "$site"; then
    say "Nginx already has HTTPS set up for ${DOMAIN}; leaving it unchanged."
  else
    say "Configuring Nginx for ${DOMAIN}..."
    $SUDO tee "$site" >/dev/null <<NGINX
server {
    listen 80;
    listen [::]:80;
    server_name ${DOMAIN} www.${DOMAIN};

    client_max_body_size 10m;

    location / {
        proxy_pass http://127.0.0.1:${PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
NGINX
  fi
  $SUDO ln -sf "$site" "/etc/nginx/sites-enabled/${SERVICE_NAME}"
  $SUDO rm -f /etc/nginx/sites-enabled/default
  $SUDO nginx -t
  $SUDO systemctl enable nginx >/dev/null
  $SUDO systemctl reload nginx || $SUDO systemctl restart nginx
}

open_firewall() {
  if command -v ufw >/dev/null 2>&1 && $SUDO ufw status | grep -q '^Status: active'; then
    say "Opening the firewall for web traffic..."
    $SUDO ufw allow OpenSSH >/dev/null || true
    $SUDO ufw allow 'Nginx Full' >/dev/null || true
  fi
}

main() {
  command -v apt-get >/dev/null 2>&1 || fail "This script supports Ubuntu and Debian servers."

  configure

  say "Installing system packages (Nginx, Certbot, tools)..."
  $SUDO apt-get update -y
  $SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y curl git unzip ca-certificates nginx certbot python3-certbot-nginx

  ensure_node
  ensure_bun
  ensure_swap
  build_app
  write_service
  wait_for_app
  write_nginx
  open_firewall

  say "Done! Bazar Share is running on http://${DOMAIN}"
  echo "Next: run 'bash ssl.sh' to turn on HTTPS. Later, run 'bash update.sh' to update the site."
  echo "To change the domain, emails or database address, run 'bash setup.sh' again (then 'bash ssl.sh' if the domain changed)."
}

main "$@"
