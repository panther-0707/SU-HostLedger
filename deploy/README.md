# Deploying on the Tardis sandbox

1. `git clone` the repo into your home, install Node 22.13+ (nvm), `npm ci && npm run build`.
2. `mkdir ~/hostledger-data`; copy `hostledger.env.example` to `~/hostledger.env`, fill it in, `chmod 600 ~/hostledger.env`.
3. Copy the `*.service` and `*.timer` files to `~/.local/share/systemd/user/`, then
   `systemctl --user daemon-reload`, `systemctl --user enable --now hostledger.service hostledger-reminders.timer hostledger-backup.timer`.
4. Create an Endpoint in https://console.tardisproject.uk -> 192.168.0.130 : 4823.
5. Update later with `./deploy/update.sh`.

The unit files point at one exact Node version (`v22.23.5`). If you change Node with nvm, edit them.
