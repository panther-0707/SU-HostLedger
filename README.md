# LevyNudge

> Renamed from HostLedger. The repository, service files, database file and `HOSTLEDGER_*` settings keep the old name so nothing already deployed breaks.

**The visitor levy, worked out for every booking.**

LevyNudge is compliance software for small UK holiday-let hosts (1 to 20 properties). Hosts bring in their
Airbnb and Booking.com bookings, and LevyNudge works out the visitor levy on every stay, prepares each
quarterly return in the format the council asks for, and reminds them before every register, licence and
Making Tax Digital deadline.

## Why it exists

Between January and April 2027 almost every UK nation adds new paperwork for small hosts:

| Where | What | When |
|---|---|---|
| Edinburgh | 5% levy, first 5 nights, quarterly returns | Live since 24 July 2026 |
| Glasgow | 5% levy, every night | 25 January 2027 |
| Aberdeen | 7% levy | 1 April 2027 |
| Stirling | 3% levy | 14 June 2027 |
| West Dunbartonshire | 5% levy | 1 July 2027 |
| Cardiff | £1.30 per person per night | 1 April 2027 |
| All of Wales | Visitor accommodation register | By 31 March 2027 |
| England | Short-term let register | Expected March 2027 |
| UK | Making Tax Digital for income over £30k | 6 April 2027 |

Every one has different rules, start dates and booking-date triggers. Big hotels have finance teams; a host
with one flat has the same quarterly return and the same penalties.

## Features

- **Levy engine**: percentage levies with night caps (Scotland) and per-person-per-night levies (Wales),
  booking-date triggers, stays that straddle a start date, VAT, mandatory vs optional cleaning, extras,
  cancellations and no-shows. Every result shows its working.
- **Quarterly returns**: monthly figures in the form visitorlevy.scot asks for (accommodation revenue,
  revenue booked before the trigger date, revenue beyond the night cap), plus every stay. Download CSV, print
  or save as PDF, and mark as submitted and paid.
- **Import**: Airbnb reservations and transaction exports, Booking.com reservation exports, and a LevyNudge
  template. Preview before saving; re-importing updates bookings instead of duplicating them.
- **Add from email**: paste a booking confirmation and get a pre-filled booking. Works offline with built-in
  rules; optionally uses Claude if `ANTHROPIC_API_KEY` is set.
- **Deadlines**: returns, payments, Welsh and English registers, Scottish licence renewals and MTD updates,
  with a "what's changing" feed and an `.ics` export for Google, Apple or Outlook Calendar.
- **Making Tax Digital**: income and expenses by HMRC quarter, running totals, and a check on when MTD
  applies based on qualifying income.
- **Rules by area**: plain-English rules for every area, each linked to its official source, with
  unconfirmed details flagged rather than guessed.
- **Public levy calculator** and landing page with a waitlist.

## Quick start

Needs **Node.js 22.13 or newer** (check with `node -v`). Nothing needs compiling, so it installs the same
way on Windows, macOS and Linux.

```bash
npm install
npm run seed      # optional: creates a demo account with 18 months of bookings
npm run dev
```

Open http://localhost:3000. The demo account is `demo@hostledger.app` / `demo-host-2027`.

The SQLite database is created automatically at `data/hostledger.db` on first run. `npm run db:reset`
deletes it.

Sample files to try the import and email features are in [`samples/`](samples).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm test` | Unit tests (Vitest) |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npm run seed` | Create or reset the demo account |
| `npm run db:reset` | Delete the local database |

## Configuration

All optional.

| Variable | Purpose |
|---|---|
| `DATABASE_PATH` | Where the SQLite file lives (default `data/hostledger.db`) |
| `ANTHROPIC_API_KEY` | Turns on AI reading of booking emails |
| `HOSTLEDGER_AI_MODEL` | Model for email reading (default `claude-haiku-5-5`) |
| `HOSTLEDGER_TODAY` | Pin "today" (`YYYY-MM-DD`) for demos and testing |
| `HOSTLEDGER_INSECURE_COOKIES` | Set to `1` to run the production build over plain HTTP on a non-localhost address |

## How it's built

- **Next.js 16** (App Router, server actions), **React 19**, **Tailwind CSS 4**, TypeScript.
- **SQLite** built into Node.js (`node:sqlite`), so there are no native modules to compile. Plain SQL and a
  tiny migration runner (`src/lib/db`).
- Email and password accounts: bcrypt password hashes, random session tokens stored as SHA-256 hashes, and
  httpOnly cookies. Every query is scoped to the signed-in user (`src/lib/data/repo.ts`).

```
src/
  lib/
    levy/          rules engine: jurisdictions, calculation, return periods, returns, postcodes
    mtd/           Making Tax Digital quarters, thresholds, summaries
    import/        CSV parsing for Airbnb, Booking.com and the template
    parse-email/   booking email parser (rules + optional AI)
    compliance/    deadline calendar and rule-change feed
    data/          database access (always scoped by user)
    services.ts    joins stored data with the engines
  app/
    (marketing)/   landing page, pricing, calculator
    (auth)/        sign in and sign up
    dashboard/     the app
scripts/           seed and reset
samples/           example exports and email
```

The engines in `src/lib` are pure functions with no I/O, so they're easy to test and are shared by the
server, the live booking preview and the public calculator.

### Adding a new council

1. Add an entry to `JURISDICTIONS` in `src/lib/levy/jurisdictions.ts`: rate, night cap, start date,
   booking-date trigger, retention, filing timetable and official sources. Set `hasUnconfirmedDetails` if
   anything isn't published yet.
2. Optionally map its postcode districts in `src/lib/levy/postcodes.ts`.
3. Add a "what's changing" entry in `src/lib/compliance/updates.ts`.
4. Add tests in `src/lib/levy/engine.test.ts` using the council's own worked examples.

## Testing

`npm test` runs 89 unit tests covering the levy engine (including the Welsh Revenue Authority's and
Edinburgh's worked examples), return periods, MTD, CSV and email parsing, the deadline calendar, postcode
lookup, and the data layer, including checks that one account can never read another's data.

`e2e/journey.py` runs the full user journey in a real browser: sign up, add a property, import,
deduplicate, email parsing, manual booking with nightly prices, filing a return, expenses, password
change, sign in again, and cross-account isolation. It passes against both the development and production
builds. See the top of the file for how to run it.

## Deploying

SQLite needs a persistent disk, so deploy to a host with a volume (Railway, Fly.io, Render or a small VPS):
`npm run build && npm start`, with `DATABASE_PATH` pointing at the volume. Serverless platforms like
Vercel don't keep files between requests; to use one, swap the data layer for Postgres or Turso (all SQL is
in `src/lib/db` and `src/lib/data/repo.ts`).

## Roadmap

- Stripe billing (£7 per property per month, flat)
- Submit MTD updates directly through HMRC's API (requires HMRC software recognition)
- A forwarding email address per host, so booking confirmations are added automatically
- Integrations with channel managers that have open APIs (Smoobu, Beds24, Lodgify)
- Agency and accountant workspace with many clients
- English mayoral levies as each one is announced

## Disclaimer

LevyNudge is software that helps hosts keep records and prepare returns. It isn't tax or legal advice.
Rules were checked against official sources on 30 November 2026; councils can change them, so check the
linked sources before relying on a figure.

## Going live

Everything below is configured with environment variables. On the Tardis server they live in `~/hostledger.env`
(see `deploy/hostledger.env.example`).

| Setting | What it does |
| --- | --- |
| `APP_URL` | Public address, used in emailed links and Stripe redirects |
| `CONTACT_EMAIL`, `LEGAL_ENTITY` | Shown on the privacy policy and terms |
| `SMTP_URL` or `RESEND_API_KEY`, `EMAIL_FROM` | Sends verification, reset and reminder emails. With neither, emails are saved to the `email_outbox` table |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_HOST` | Turns on payments |

**Stripe in one command.** Get your secret key from the Stripe dashboard (Developers → API keys; use the test key first), then on the server run `./deploy/run.sh stripe:setup`. It creates the two prices and the webhook, and prints the lines to paste into `~/hostledger.env`.

**Billing.** New accounts get a 30-day trial. After it ends, adding properties, bookings, imports and expenses needs a
subscription; viewing, downloading and filing never stops. Billing is per property: the Stripe quantity follows the number
of properties automatically. In Stripe, create a recurring monthly price (£7 per property; the `stripe:setup` command creates it), a webhook endpoint at
`https://YOUR-SITE/api/stripe/webhook` listening for `checkout.session.completed` and `customer.subscription.created`,
`.updated` and `.deleted`, and turn on the customer portal.

**Scheduled jobs** (systemd timers in `deploy/`): `npm run reminders` emails deadline reminders each morning;
`npm run backup` keeps the 14 newest copies of the database in `~/hostledger-backups`. Copy that folder off the server too.

**Other commands:** `npm run demo:remove` deletes the public demo account.
