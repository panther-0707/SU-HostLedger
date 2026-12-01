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
];
