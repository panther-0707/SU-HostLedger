# Deploying on the Tardis sandbox

1. `git clone` the repo into your home, install Node 22.13+ (nvm), `npm ci && npm run build`.
2. `mkdir ~/hostledger-data`; copy `hostledger.env.example` to `~/hostledger.env`, fill it in, `chmod 600 ~/hostledger.env`.
3. Copy the `*.service` and `*.timer` files to `~/.local/share/systemd/user/`, then
   `systemctl --user daemon-reload`, `systemctl --user enable --now hostledger.service hostledger-reminders.timer hostledger-backup.timer`.
4. Create an Endpoint in https://console.tardisproject.uk -> 192.168.0.130 : 4823.
5. Update later with `./deploy/update.sh`.

The unit files point at one exact Node version (`v22.23.5`). If you change Node with nvm, edit them.

## Off-site backups on a homelab

Tardis writes a database backup every night. To keep a copy somewhere else, the homelab pulls them:

1. On the homelab: `sudo apt install rsync sqlite3 age`, then `ssh-keygen -t ed25519` (no passphrase) and add the public key to `~/.ssh/authorized_keys` on Tardis.
2. Copy `deploy/homelab-pull-backups.sh` to the homelab and test it: `TARDIS_HOST=panther@<tardis-address> ./homelab-pull-backups.sh`
3. Run it every morning (after Tardis's 03:30 backup): `crontab -e` and add
   `30 5 * * * TARDIS_HOST=panther@<tardis-address> /home/panther/homelab-pull-backups.sh >> /home/panther/backup.log 2>&1`
4. Once in a while, restore the newest copy somewhere harmless and open it, because a backup you have never restored is only a hope.

Backups contain hosts' personal data. Keep the homelab disk encrypted or set `AGE_RECIPIENT` and store the private key elsewhere, and never put backups in a shared folder.

## Running on the homelab, with Tardis as the off-site copy

The app and its database live on the homelab (behind a Cloudflare Tunnel). Each night the homelab backs up
to `~/hostledger-backups`; `push-backups-offsite.sh` then encrypts those files with `age` and copies them to another
machine such as Tardis. See the comments at the top of that script for the one-off key setup, and add it to cron
after the 03:30 backup, for example:
`30 4 * * * REMOTE=user@host AGE_RECIPIENT=age1... /home/panther/SU-HostLedger/deploy/push-backups-offsite.sh >> /home/panther/offsite.log 2>&1`

## Promo codes (free months)

```
./deploy/run.sh promo add EDINBURGH 90            # 90 free days, unlimited uses
./deploy/run.sh promo add EDINBURGH 90 50         # at most 50 people
./deploy/run.sh promo add EDINBURGH 90 50 2027-03-31   # code stops working after this date
./deploy/run.sh promo list
```

Share `https://levynudge.co.uk/signup?code=EDINBURGH` to pre-fill the code. People can also type it at sign-up or on the Billing page. A code sets the trial end to today + N days (never shorter than the standard 30) and works once per account.
