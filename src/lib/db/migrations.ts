/**
 * Database migrations. Each one runs once, in order, the first time the app
 * opens the database. Never edit a migration that has shipped: add a new one.
 */
export const MIGRATIONS: { id: number; name: string; sql: string }[] = [
  {
    id: 1,
    name: "initial schema",
    sql: `
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT 'trial',
  other_income_pence INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,               -- sha256 of the cookie token
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX sessions_user ON sessions(user_id);

CREATE TABLE properties (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  postcode TEXT NOT NULL DEFAULT '',
  jurisdiction_id TEXT NOT NULL,
  accommodation_type TEXT NOT NULL,
  vat_registered INTEGER NOT NULL DEFAULT 0,
  prices_include_vat INTEGER NOT NULL DEFAULT 1,
  licence_number TEXT,
  licence_expiry TEXT,
  registration_number TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX properties_user ON properties(user_id);

CREATE TABLE bookings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  reference TEXT,
  guest_name TEXT,
  booking_date TEXT,
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  adults INTEGER NOT NULL DEFAULT 1,
  children INTEGER NOT NULL DEFAULT 0,
  accommodation_pence INTEGER NOT NULL,
  cleaning_fee_pence INTEGER NOT NULL DEFAULT 0,
  cleaning_optional INTEGER NOT NULL DEFAULT 0,
  extras_pence INTEGER NOT NULL DEFAULT 0,
  nightly_pence TEXT,                -- optional JSON array of per-night prices
  status TEXT NOT NULL DEFAULT 'confirmed',
  source TEXT NOT NULL DEFAULT 'manual',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX bookings_property_checkin ON bookings(property_id, check_in);
CREATE INDEX bookings_user_checkin ON bookings(user_id, check_in);
CREATE UNIQUE INDEX bookings_channel_ref ON bookings(property_id, channel, reference) WHERE reference IS NOT NULL;

CREATE TABLE expenses (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id TEXT REFERENCES properties(id) ON DELETE SET NULL,
  date TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  amount_pence INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX expenses_user_date ON expenses(user_id, date);

CREATE TABLE filings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id TEXT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  jurisdiction_id TEXT NOT NULL,
  period_key TEXT NOT NULL,
  levy_due_pence INTEGER NOT NULL,
  payable_pence INTEGER NOT NULL,
  filed_at TEXT,
  paid_at TEXT,
  reference TEXT,
  UNIQUE(property_id, jurisdiction_id, period_key)
);

CREATE TABLE leads (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  area TEXT,
  source TEXT NOT NULL DEFAULT 'landing',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`,
  },
  {
    id: 2,
    name: "email verification, password reset, billing, reminders",
    sql: `
ALTER TABLE users ADD COLUMN email_verified_at TEXT;
ALTER TABLE users ADD COLUMN reminders_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN stripe_customer_id TEXT;
ALTER TABLE users ADD COLUMN stripe_subscription_id TEXT;
ALTER TABLE users ADD COLUMN subscription_status TEXT;      -- Stripe status: active, past_due, canceled...
ALTER TABLE users ADD COLUMN subscription_plan TEXT;        -- 'host' | 'host_mtd'
ALTER TABLE users ADD COLUMN subscription_quantity INTEGER;
ALTER TABLE users ADD COLUMN subscription_period_end TEXT;
CREATE UNIQUE INDEX users_stripe_customer ON users(stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;

CREATE TABLE auth_tokens (
  id TEXT PRIMARY KEY,               -- sha256 of the emailed token
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL,             -- 'reset' | 'verify'
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX auth_tokens_user ON auth_tokens(user_id, purpose, created_at);

CREATE TABLE reminders_sent (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reminder_key TEXT NOT NULL,
  sent_on TEXT NOT NULL,
  PRIMARY KEY (user_id, reminder_key)
);

CREATE TABLE email_outbox (
  id TEXT PRIMARY KEY,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE stripe_events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  received_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`,
  },
  {
    id: 3,
    name: "contact form messages",
    sql: `
CREATE TABLE contact_messages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`,
  },
  {
    id: 4,
    name: "promo codes",
    sql: `
ALTER TABLE users ADD COLUMN trial_ends_on TEXT;
ALTER TABLE users ADD COLUMN promo_code TEXT;
CREATE TABLE promo_codes (
  code TEXT PRIMARY KEY,
  trial_days INTEGER NOT NULL,
  max_uses INTEGER,
  uses INTEGER NOT NULL DEFAULT 0,
  expires_on TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`,
  },
];
