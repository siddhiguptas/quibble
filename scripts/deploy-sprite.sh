#!/usr/bin/env bash
set -euo pipefail

# Run inside the primary Fly.io Sprite (/home/sprite/quibble)
APP_DIR="${QUIBBLE_APP_DIR:-/home/sprite/quibble}"
cd "$APP_DIR"

echo "[quibble] Ensuring persistent ext4 directories under /var/quibble..."
sudo mkdir -p /var/quibble /var/quibble/vault /var/quibble/memos /var/quibble/artifacts
sudo chown -R "$(whoami)" /var/quibble

echo "[quibble] Installing dependencies and building shared, server, and web workspaces..."
npm ci && npm run build

echo "[quibble] Registering persistent web service on port 3000..."
sprite-env services create web \
  --cmd node \
  --args "apps/server/dist/index.js" \
  --dir /home/sprite/quibble \
  --http-port 3000 \
  --no-stream

echo "[quibble] Exposing Sprite public HTTP URL..."
sprite config update --url-auth public

echo "[quibble] Creating clean baseline Firecracker checkpoint..."
sprite checkpoint create --comment "clean-demo-baseline"

echo "[quibble] Deployment complete. Verify via GET /api/health and GET /api/env-proof."
