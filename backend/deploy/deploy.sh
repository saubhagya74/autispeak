#!/usr/bin/env bash
# Builds the API and ships it to carcam-vm via `az vm run-command` (SSH is closed on the VM).
# Does not touch CarCam (carsrv). Requires /etc/autispeak.env to exist on the VM (see autispeak.env.example).
set -euo pipefail
cd "$(dirname "$0")/.."
npm ci --no-audit --no-fund >/dev/null && npm test >/dev/null && npm run build >/dev/null
COPYFILE_DISABLE=1 tar czf /tmp/as-backend.tgz --no-xattrs dist package.json package-lock.json deploy 2>/dev/null \
  || COPYFILE_DISABLE=1 tar czf /tmp/as-backend.tgz dist package.json package-lock.json deploy
cat > /tmp/as-deploy.sh <<SCRIPT
set -e
echo '$(base64 < /tmp/as-backend.tgz | tr -d '\n')' | base64 -d > /tmp/as-backend.tgz
id autispeak >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin autispeak
mkdir -p /opt/autispeak/backend && rm -rf /opt/autispeak/backend/dist
tar xzf /tmp/as-backend.tgz -C /opt/autispeak/backend 2>/dev/null
cd /opt/autispeak/backend && npm ci --omit=dev --no-audit --no-fund >/dev/null
install -m 755 deploy/autispeak-net.sh /usr/local/sbin/autispeak-net.sh
cp deploy/autispeak.service /etc/systemd/system/ && cp deploy/Caddyfile /etc/caddy/Caddyfile
systemctl daemon-reload && systemctl restart autispeak && systemctl reload caddy
sleep 5; systemctl is-active autispeak caddy carsrv; curl -s http://127.0.0.1:3000/api/health
SCRIPT
az vm run-command invoke -g CARCAM-RG -n carcam-vm --command-id RunShellScript --scripts @/tmp/as-deploy.sh --query "value[0].message" -o tsv
