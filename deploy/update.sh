#!/usr/bin/env bash
# Run on the server to deploy the latest main.
set -euo pipefail
cd "$(dirname "$0")/.."
git pull
npm ci
npm run build
systemctl --user daemon-reload
systemctl --user restart hostledger.service
echo "Deployed."
