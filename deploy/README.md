# Deploying on the Tardis sandbox

See the step-by-step in the chat handover; short version:

1. `git clone` the repo into your home, install Node 22.13+ (nvm), `npm ci && npm run build`.
2. `mkdir ~/hostledger-data` and copy `deploy/hostledger.service` to `~/.local/share/systemd/user/`.
3. `systemctl --user daemon-reload && systemctl --user enable --now hostledger.service`
4. Create an Endpoint in https://console.tardisproject.uk -> 192.168.0.130 : 4823.
5. Back up `~/hostledger-data/hostledger.db` regularly.
