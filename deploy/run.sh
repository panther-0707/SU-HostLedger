#!/usr/bin/env bash
# Runs an npm script against the LIVE database with the server's settings, e.g.
#   ./deploy/run.sh demo:remove
#   ./deploy/run.sh backup
#   ./deploy/run.sh email:test you@gmail.com
set -euo pipefail
cd "$(dirname "$0")/.."
set -a
[ -f "$HOME/hostledger.env" ] && . "$HOME/hostledger.env"
set +a
export DATABASE_PATH="${DATABASE_PATH:-$HOME/hostledger-data/hostledger.db}"
export DATABASE_JOURNAL=DELETE NODE_ENV=production
npm run -s "$@"
