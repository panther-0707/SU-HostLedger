#!/usr/bin/env bash
# Runs on the HOMELAB (not on Tardis). Pulls HostLedger's nightly database backups from
# Tardis, checks each new one is a healthy SQLite file, and keeps the newest 60 copies.
#
#   TARDIS_HOST=panther@192.168.0.130 ./homelab-pull-backups.sh
#
# Optional: AGE_RECIPIENT=age1... also stores an encrypted copy (needs `age` installed).
# The homelab pulls, so Tardis never holds a key to your homelab.
set -euo pipefail

TARDIS_HOST="${TARDIS_HOST:?Set TARDIS_HOST, for example panther@192.168.0.130}"
REMOTE_DIR="${REMOTE_DIR:-hostledger-backups}"
DEST="${DEST:-$HOME/hostledger-offsite}"
KEEP="${KEEP:-60}"

mkdir -p "$DEST"
chmod 700 "$DEST"

rsync -a --ignore-existing -e "ssh -o BatchMode=yes" "$TARDIS_HOST:$REMOTE_DIR/hostledger-*.db" "$DEST/"

newest=$(ls -1 "$DEST"/hostledger-*.db 2>/dev/null | sort | tail -n 1 || true)
[ -n "$newest" ] || { echo "No backups found in $DEST" >&2; exit 1; }

if command -v sqlite3 >/dev/null; then
  result=$(sqlite3 "$newest" "PRAGMA integrity_check;")
  [ "$result" = "ok" ] || { echo "Integrity check FAILED for $newest: $result" >&2; exit 1; }
fi

if [ -n "${AGE_RECIPIENT:-}" ]; then
  for f in "$DEST"/hostledger-*.db; do
    [ -e "$f.age" ] || age -r "$AGE_RECIPIENT" -o "$f.age" "$f"
  done
fi

# Keep the newest $KEEP copies of each kind.
for pattern in 'hostledger-*.db' 'hostledger-*.db.age'; do
  ls -1 "$DEST"/$pattern 2>/dev/null | sort | head -n -"$KEEP" | xargs -r rm -f
done

echo "OK: newest backup $(basename "$newest"), $(ls -1 "$DEST"/hostledger-*.db | wc -l) copies kept in $DEST"
