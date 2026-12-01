#!/usr/bin/env bash
# Runs on the server that hosts LevyNudge (the homelab). Encrypts the newest database backups
# with `age` and copies them to another machine (for example Tardis), so a dead disk or a
# stolen laptop doesn't lose your hosts' data. Only the encrypted copies leave the machine.
#
#   REMOTE=panther@some-host AGE_RECIPIENT=age1... ./push-backups-offsite.sh
#
# One-off setup:  age-keygen -o ~/levynudge-backup.key   (prints the public key, "age1...")
# Keep that key file OFF this machine (your own computer or a password manager): it is the only way to restore.
# Optional: SSH_OPTS="-p 2222"  REMOTE_DIR=levynudge-offsite  SRC=~/hostledger-backups  KEEP=30
set -euo pipefail

REMOTE="${REMOTE:?Set REMOTE, for example panther@your-tardis-host}"
AGE_RECIPIENT="${AGE_RECIPIENT:?Set AGE_RECIPIENT to the age1... public key}"
SRC="${SRC:-$HOME/hostledger-backups}"
STAGE="${STAGE:-$HOME/levynudge-offsite-encrypted}"
REMOTE_DIR="${REMOTE_DIR:-levynudge-offsite}"
KEEP="${KEEP:-30}"
SSH_OPTS="${SSH_OPTS:-}"

mkdir -p "$STAGE"
chmod 700 "$STAGE"

shopt -s nullglob
for f in "$SRC"/hostledger-*.db; do
  out="$STAGE/$(basename "$f").age"
  [ -e "$out" ] || age -r "$AGE_RECIPIENT" -o "$out" "$f"
done
# keep the newest $KEEP encrypted copies locally too
ls -1 "$STAGE"/hostledger-*.db.age 2>/dev/null | sort | head -n -"$KEEP" | xargs -r rm -f

# shellcheck disable=SC2086
ssh $SSH_OPTS -o BatchMode=yes "$REMOTE" "mkdir -p '$REMOTE_DIR' && chmod 700 '$REMOTE_DIR'"
# shellcheck disable=SC2086
rsync -a --delete -e "ssh $SSH_OPTS -o BatchMode=yes" "$STAGE"/ "$REMOTE:$REMOTE_DIR/"

echo "OK: $(ls -1 "$STAGE"/hostledger-*.db.age | wc -l) encrypted backups copied to $REMOTE:$REMOTE_DIR"
