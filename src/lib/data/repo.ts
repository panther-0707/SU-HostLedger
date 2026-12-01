/**
 * Data access. Every function that reads or writes a host's data takes the
 * user id and filters by it, so one account can never touch another's rows.
 */
import { createHash, randomBytes } from "node:crypto";
import { getDb, newId } from "@/lib/db";
import { addDays, type ISODate } from "@/lib/dates";
import type { Pence } from "@/lib/money";
import type { AccommodationType, BookingStatus, PropertyContext } from "@/lib/levy/types";
import type { Channel } from "@/lib/import/csv";
import type { ReturnBooking } from "@/lib/levy/returns";

/* ---------- users ---------- */

export interface User {
  id: string;
  email: string;
  name: string;
  plan: string;
  otherIncomePence: Pence;
  createdAt: string;
  emailVerifiedAt: string | null;
  remindersEnabled: boolean;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: string | null;
  subscriptionPlan: string | null;
  subscriptionQuantity: number | null;
  subscriptionPeriodEnd: string | null;
  /** Set when a promo code extends the free trial. */
  trialEndsOn: string | null;
  promoCode: string | null;
}

interface UserRow {
  id: string;
  email: string;
  name: string;
  plan: string;
  other_income_pence: number;
  created_at: string;
  password_hash: string;
  email_verified_at: string | null;
  reminders_enabled: number;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  subscription_status: string | null;
  subscription_plan: string | null;
  subscription_quantity: number | null;
  subscription_period_end: string | null;
  trial_ends_on: string | null;
  promo_code: string | null;
}

const toUser = (r: UserRow): User => ({
  id: r.id,
  email: r.email,
  name: r.name,
  plan: r.plan,
  otherIncomePence: r.other_income_pence,
  createdAt: r.created_at,
  emailVerifiedAt: r.email_verified_at,
  remindersEnabled: r.reminders_enabled === 1,
  stripeCustomerId: r.stripe_customer_id,
  stripeSubscriptionId: r.stripe_subscription_id,
  subscriptionStatus: r.subscription_status,
  subscriptionPlan: r.subscription_plan,
  subscriptionQuantity: r.subscription_quantity,
  subscriptionPeriodEnd: r.subscription_period_end,
  trialEndsOn: r.trial_ends_on,
  promoCode: r.promo_code,
});

export function createUser(input: { email: string; name: string; passwordHash: string }): User {
  const id = newId();
  getDb()
    .prepare("INSERT INTO users (id, email, name, password_hash) VALUES (?, ?, ?, ?)")
    .run(id, input.email.trim().toLowerCase(), input.name.trim(), input.passwordHash);
  return findUserById(id)!;
}

export function findUserByEmail(email: string): (User & { passwordHash: string }) | null {
  const r = getDb().prepare("SELECT * FROM users WHERE email = ?").get(email.trim().toLowerCase()) as
    | UserRow
    | undefined;
  return r ? { ...toUser(r), passwordHash: r.password_hash } : null;
}

export function findUserById(id: string): User | null {
  const r = getDb().prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
  return r ? toUser(r) : null;
}

export function updateUserProfile(userId: string, input: { name: string; otherIncomePence: Pence }): void {
  getDb()
    .prepare("UPDATE users SET name = ?, other_income_pence = ? WHERE id = ?")
    .run(input.name.trim(), input.otherIncomePence, userId);
}

export function updateUserPassword(userId: string, passwordHash: string): void {
  getDb().prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(passwordHash, userId);
}

export function listUsers(): User[] {
  return (getDb().prepare("SELECT * FROM users ORDER BY created_at").all() as UserRow[]).map(toUser);
}

export interface SubscriptionUpdate {
  customerId?: string;
  subscriptionId?: string | null;
  status: string | null;
  plan: string | null;
  quantity: number | null;
  periodEnd: string | null;
}

/* ---------- promo codes ---------- */

export interface PromoCode {
  code: string;
  trialDays: number;
  maxUses: number | null;
  uses: number;
  expiresOn: string | null;
  createdAt: string;
}

interface PromoRow {
  code: string;
  trial_days: number;
  max_uses: number | null;
  uses: number;
  expires_on: string | null;
  created_at: string;
}

const toPromo = (r: PromoRow): PromoCode => ({
  code: r.code,
  trialDays: r.trial_days,
  maxUses: r.max_uses,
  uses: r.uses,
  expiresOn: r.expires_on,
  createdAt: r.created_at,
});

/** Codes are matched without caring about case or spaces. */
export function normalisePromo(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase();
}

export const PROMO_INVALID = "That code isn't valid, or it has run out.";

export function createPromoCode(input: { code: string; trialDays: number; maxUses?: number | null; expiresOn?: string | null }): PromoCode {
  const code = normalisePromo(input.code);
  if (!/^[A-Z0-9_-]{3,40}$/.test(code)) throw new Error("Codes use 3 to 40 letters, numbers, dashes or underscores.");
  if (!Number.isInteger(input.trialDays) || input.trialDays < 1 || input.trialDays > 730) throw new Error("Trial days must be a whole number from 1 to 730.");
  getDb()
    .prepare("INSERT INTO promo_codes (code, trial_days, max_uses, expires_on) VALUES (?, ?, ?, ?)")
    .run(code, input.trialDays, input.maxUses ?? null, input.expiresOn ?? null);
  return toPromo(getDb().prepare("SELECT * FROM promo_codes WHERE code = ?").get(code) as PromoRow);
}

export function listPromoCodes(): PromoCode[] {
  return (getDb().prepare("SELECT * FROM promo_codes ORDER BY created_at, code").all() as unknown as PromoRow[]).map(toPromo);
}

/** Looks a code up without using it. The reason for a "no" is deliberately vague. */
export function checkPromoCode(raw: string, today: ISODate): { ok: true; promo: PromoCode } | { ok: false; error: string } {
  const r = getDb().prepare("SELECT * FROM promo_codes WHERE code = ?").get(normalisePromo(raw)) as PromoRow | undefined;
  if (!r) return { ok: false, error: PROMO_INVALID };
  const promo = toPromo(r);
  if (promo.expiresOn && today > promo.expiresOn) return { ok: false, error: PROMO_INVALID };
  if (promo.maxUses !== null && promo.uses >= promo.maxUses) return { ok: false, error: PROMO_INVALID };
  return { ok: true, promo };
}

/** Gives the user `trialDays` of free use from today, once per account. */
export function redeemPromoCode(
  userId: string,
  raw: string,
  today: ISODate,
): { ok: true; trialEndsOn: ISODate; days: number } | { ok: false; error: string } {
  const user = findUserById(userId);
  if (!user) return { ok: false, error: PROMO_INVALID };
  if (user.promoCode) return { ok: false, error: "You've already used a promo code on this account." };
  const checked = checkPromoCode(raw, today);
  if (!checked.ok) return checked;
  const { promo } = checked;
  const end = addDays(today, promo.trialDays);
  const done = getDb().transaction(() => {
    const changed = getDb()
      .prepare("UPDATE promo_codes SET uses = uses + 1 WHERE code = ? AND (max_uses IS NULL OR uses < max_uses)")
      .run(promo.code).changes;
    if (changed !== 1) return false;
    getDb().prepare("UPDATE users SET trial_ends_on = ?, promo_code = ? WHERE id = ?").run(end, promo.code, userId);
    return true;
  })();
  return done ? { ok: true, trialEndsOn: end, days: promo.trialDays } : { ok: false, error: PROMO_INVALID };
}

/** Records what Stripe says about a user's subscription. */
export function applySubscription(userId: string, u: SubscriptionUpdate): void {
  getDb()
    .prepare(
      `UPDATE users SET
         stripe_customer_id = COALESCE(?, stripe_customer_id),
         stripe_subscription_id = ?,
         subscription_status = ?,
         subscription_plan = ?,
         subscription_quantity = ?,
         subscription_period_end = ?
       WHERE id = ?`,
    )
    .run(u.customerId ?? null, u.subscriptionId ?? null, u.status, u.plan, u.quantity, u.periodEnd, userId);
}

export function findUserByStripeCustomer(customerId: string): User | null {
  const r = getDb().prepare("SELECT * FROM users WHERE stripe_customer_id = ?").get(customerId) as UserRow | undefined;
  return r ? toUser(r) : null;
}

/** Returns true the first time an event id is seen, false for repeats. Stripe retries, so webhooks must be idempotent. */
export function recordStripeEvent(id: string, type: string): boolean {
  return getDb().prepare("INSERT OR IGNORE INTO stripe_events (id, type) VALUES (?, ?)").run(id, type).changes === 1;
}

export function forgetStripeEvent(id: string): void {
  getDb().prepare("DELETE FROM stripe_events WHERE id = ?").run(id);
}

export function setRemindersEnabled(userId: string, enabled: boolean): void {
  getDb().prepare("UPDATE users SET reminders_enabled = ? WHERE id = ?").run(enabled ? 1 : 0, userId);
}

export function markEmailVerified(userId: string): void {
  getDb()
    .prepare("UPDATE users SET email_verified_at = COALESCE(email_verified_at, datetime('now')) WHERE id = ?")
    .run(userId);
}

/* ---------- emailed one-time tokens (verify email, reset password) ---------- */

export type TokenPurpose = "verify" | "reset";
const TOKEN_MINUTES: Record<TokenPurpose, number> = { verify: 3 * 24 * 60, reset: 60 };
/** Stops anyone using the forms to flood an inbox. */
const MAX_TOKENS_PER_HOUR = 5;

/** Returns the token to email, or null if this user has asked for too many in the last hour. */
export function createAuthToken(userId: string, purpose: TokenPurpose, now = new Date()): string | null {
  const db = getDb();
  const recent = db
    .prepare("SELECT COUNT(*) AS n FROM auth_tokens WHERE user_id = ? AND purpose = ? AND created_at > ?")
    .get(userId, purpose, new Date(now.getTime() - 3_600_000).toISOString()) as { n: number };
  if (recent.n >= MAX_TOKENS_PER_HOUR) return null;
  const token = randomBytes(32).toString("base64url");
  db.prepare("INSERT INTO auth_tokens (id, user_id, purpose, expires_at, created_at) VALUES (?, ?, ?, ?, ?)").run(
    hashToken(token),
    userId,
    purpose,
    new Date(now.getTime() + TOKEN_MINUTES[purpose] * 60_000).toISOString(),
    now.toISOString(),
  );
  return token;
}

/** Looks up a token without using it up. */
export function peekAuthToken(token: string, purpose: TokenPurpose, now = new Date()): string | null {
  const r = getDb()
    .prepare("SELECT user_id, expires_at, used_at FROM auth_tokens WHERE id = ? AND purpose = ?")
    .get(hashToken(token), purpose) as { user_id: string; expires_at: string; used_at: string | null } | undefined;
  if (!r || r.used_at || new Date(r.expires_at).getTime() < now.getTime()) return null;
  return r.user_id;
}

/** Checks a token and marks it used, so it only ever works once. Returns the user id. */
export function consumeAuthToken(token: string, purpose: TokenPurpose, now = new Date()): string | null {
  const userId = peekAuthToken(token, purpose, now);
  if (!userId) return null;
  const res = getDb()
    .prepare("UPDATE auth_tokens SET used_at = ? WHERE id = ? AND used_at IS NULL")
    .run(now.toISOString(), hashToken(token));
  return res.changes === 1 ? userId : null;
}

export function deleteUser(userId: string): void {
  getDb().prepare("DELETE FROM users WHERE id = ?").run(userId);
}

/* ---------- sessions ---------- */

const SESSION_DAYS = 30;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createSession(userId: string): { token: string; expiresAt: Date } {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  getDb()
    .prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)")
    .run(hashToken(token), userId, expiresAt.toISOString());
  return { token, expiresAt };
}

export function findUserBySessionToken(token: string): User | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.* , s.expires_at AS s_expires FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?`,
    )
    .get(hashToken(token)) as (UserRow & { s_expires: string }) | undefined;
  if (!row) return null;
  if (new Date(row.s_expires).getTime() < Date.now()) {
    db.prepare("DELETE FROM sessions WHERE id = ?").run(hashToken(token));
    return null;
  }
  return toUser(row);
}

export function deleteSession(token: string): void {
  getDb().prepare("DELETE FROM sessions WHERE id = ?").run(hashToken(token));
}

export function deleteSessionsForUser(userId: string): void {
  getDb().prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
}

/* ---------- properties ---------- */

export interface Property extends PropertyContext {
  id: string;
  userId: string;
  name: string;
  address: string;
  postcode: string;
  licenceNumber: string | null;
  licenceExpiry: ISODate | null;
  registrationNumber: string | null;
  createdAt: string;
}

export type PropertyInput = Omit<Property, "id" | "userId" | "createdAt">;

interface PropertyRow {
  id: string;
  user_id: string;
  name: string;
  address: string;
  postcode: string;
  jurisdiction_id: string;
  accommodation_type: string;
  vat_registered: number;
  prices_include_vat: number;
  licence_number: string | null;
  licence_expiry: string | null;
  registration_number: string | null;
  created_at: string;
}

const toProperty = (r: PropertyRow): Property => ({
  id: r.id,
  userId: r.user_id,
  name: r.name,
  address: r.address,
  postcode: r.postcode,
  jurisdictionId: r.jurisdiction_id,
  accommodationType: r.accommodation_type as AccommodationType,
  vatRegistered: !!r.vat_registered,
  pricesIncludeVat: !!r.prices_include_vat,
  licenceNumber: r.licence_number,
  licenceExpiry: r.licence_expiry,
  registrationNumber: r.registration_number,
  createdAt: r.created_at,
});

export function listProperties(userId: string): Property[] {
  return (
    getDb().prepare("SELECT * FROM properties WHERE user_id = ? ORDER BY name COLLATE NOCASE").all(userId) as PropertyRow[]
  ).map(toProperty);
}

export function getProperty(userId: string, id: string): Property | null {
  const r = getDb().prepare("SELECT * FROM properties WHERE user_id = ? AND id = ?").get(userId, id) as
    | PropertyRow
    | undefined;
  return r ? toProperty(r) : null;
}

export function createProperty(userId: string, p: PropertyInput): Property {
  const id = newId();
  getDb()
    .prepare(
      `INSERT INTO properties (id, user_id, name, address, postcode, jurisdiction_id, accommodation_type,
        vat_registered, prices_include_vat, licence_number, licence_expiry, registration_number)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      userId,
      p.name,
      p.address,
      p.postcode,
      p.jurisdictionId,
      p.accommodationType,
      p.vatRegistered ? 1 : 0,
      p.pricesIncludeVat ? 1 : 0,
      p.licenceNumber,
      p.licenceExpiry,
      p.registrationNumber,
    );
  return getProperty(userId, id)!;
}

export function updateProperty(userId: string, id: string, p: PropertyInput): boolean {
  const res = getDb()
    .prepare(
      `UPDATE properties SET name = ?, address = ?, postcode = ?, jurisdiction_id = ?, accommodation_type = ?,
        vat_registered = ?, prices_include_vat = ?, licence_number = ?, licence_expiry = ?, registration_number = ?
       WHERE user_id = ? AND id = ?`,
    )
    .run(
      p.name,
      p.address,
      p.postcode,
      p.jurisdictionId,
      p.accommodationType,
      p.vatRegistered ? 1 : 0,
      p.pricesIncludeVat ? 1 : 0,
      p.licenceNumber,
      p.licenceExpiry,
      p.registrationNumber,
      userId,
      id,
    );
  return res.changes > 0;
}

export function deleteProperty(userId: string, id: string): boolean {
  return getDb().prepare("DELETE FROM properties WHERE user_id = ? AND id = ?").run(userId, id).changes > 0;
}

/* ---------- bookings ---------- */

export interface Booking extends ReturnBooking {
  userId: string;
  propertyId: string;
  channel: Channel;
  cleaningFeePence: Pence;
  cleaningOptional: boolean;
  extrasPence: Pence;
  source: "manual" | "csv" | "email" | "demo";
  notes: string;
  createdAt: string;
}

export interface BookingInput {
  propertyId: string;
  channel: Channel;
  reference: string | null;
  guestName: string | null;
  bookingDate: ISODate | null;
  checkIn: ISODate;
  checkOut: ISODate;
  adults: number;
  children: number;
  accommodationPence: Pence;
  cleaningFeePence: Pence;
  cleaningOptional: boolean;
  extrasPence: Pence;
  nightlyPence: Pence[] | null;
  status: BookingStatus;
  source: Booking["source"];
  notes: string;
}

interface BookingRow {
  id: string;
  user_id: string;
  property_id: string;
  channel: string;
  reference: string | null;
  guest_name: string | null;
  booking_date: string | null;
  check_in: string;
  check_out: string;
  adults: number;
  children: number;
  accommodation_pence: number;
  cleaning_fee_pence: number;
  cleaning_optional: number;
  extras_pence: number;
  nightly_pence: string | null;
  status: string;
  source: string;
  notes: string;
  created_at: string;
}

function parseNightly(s: string | null): Pence[] | null {
  if (!s) return null;
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) && v.every((n) => Number.isInteger(n)) ? v : null;
  } catch {
    return null;
  }
}

const toBooking = (r: BookingRow): Booking => ({
  id: r.id,
  userId: r.user_id,
  propertyId: r.property_id,
  channel: r.channel as Channel,
  reference: r.reference,
  guestName: r.guest_name,
  bookingDate: r.booking_date,
  checkIn: r.check_in,
  checkOut: r.check_out,
  adults: r.adults,
  children: r.children,
  accommodationPence: r.accommodation_pence,
  cleaningFeePence: r.cleaning_fee_pence,
  cleaningOptional: !!r.cleaning_optional,
  extrasPence: r.extras_pence,
  nightlyPence: parseNightly(r.nightly_pence),
  status: r.status as BookingStatus,
  source: r.source as Booking["source"],
  notes: r.notes,
  createdAt: r.created_at,
});

export interface BookingFilter {
  propertyId?: string;
  from?: ISODate;
  to?: ISODate;
  status?: BookingStatus;
  channel?: Channel;
  q?: string;
  limit?: number;
  offset?: number;
}

function bookingWhere(userId: string, f: BookingFilter): { sql: string; params: unknown[] } {
  const clauses = ["user_id = ?"];
  const params: unknown[] = [userId];
  if (f.propertyId) {
    clauses.push("property_id = ?");
    params.push(f.propertyId);
  }
  if (f.from) {
    clauses.push("check_in >= ?");
    params.push(f.from);
  }
  if (f.to) {
    clauses.push("check_in <= ?");
    params.push(f.to);
  }
  if (f.status) {
    clauses.push("status = ?");
    params.push(f.status);
  }
  if (f.channel) {
    clauses.push("channel = ?");
    params.push(f.channel);
  }
  if (f.q) {
    clauses.push("(guest_name LIKE ? OR reference LIKE ?)");
    params.push(`%${f.q}%`, `%${f.q}%`);
  }
  return { sql: clauses.join(" AND "), params };
}

export function listBookings(userId: string, f: BookingFilter = {}): Booking[] {
  const { sql, params } = bookingWhere(userId, f);
  const limit = f.limit ?? 1000;
  const offset = f.offset ?? 0;
  return (
    getDb()
      .prepare(`SELECT * FROM bookings WHERE ${sql} ORDER BY check_in DESC, created_at DESC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset) as BookingRow[]
  ).map(toBooking);
}

export function countBookings(userId: string, f: BookingFilter = {}): number {
  const { sql, params } = bookingWhere(userId, f);
  return (getDb().prepare(`SELECT COUNT(*) AS n FROM bookings WHERE ${sql}`).get(...params) as { n: number }).n;
}

export function getBooking(userId: string, id: string): Booking | null {
  const r = getDb().prepare("SELECT * FROM bookings WHERE user_id = ? AND id = ?").get(userId, id) as
    | BookingRow
    | undefined;
  return r ? toBooking(r) : null;
}

function bookingParams(b: BookingInput): unknown[] {
  return [
    b.propertyId,
    b.channel,
    b.reference,
    b.guestName,
    b.bookingDate,
    b.checkIn,
    b.checkOut,
    b.adults,
    b.children,
    b.accommodationPence,
    b.cleaningFeePence,
    b.cleaningOptional ? 1 : 0,
    b.extrasPence,
    b.nightlyPence ? JSON.stringify(b.nightlyPence) : null,
    b.status,
    b.source,
    b.notes,
  ];
}

export function createBooking(userId: string, b: BookingInput): Booking {
  if (!getProperty(userId, b.propertyId)) throw new Error("Property not found");
  const id = newId();
  getDb()
    .prepare(
      `INSERT INTO bookings (id, user_id, property_id, channel, reference, guest_name, booking_date, check_in, check_out,
        adults, children, accommodation_pence, cleaning_fee_pence, cleaning_optional, extras_pence, nightly_pence,
        status, source, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(id, userId, ...bookingParams(b));
  return getBooking(userId, id)!;
}

export function updateBooking(userId: string, id: string, b: BookingInput): boolean {
  if (!getProperty(userId, b.propertyId)) return false;
  const res = getDb()
    .prepare(
      `UPDATE bookings SET property_id = ?, channel = ?, reference = ?, guest_name = ?, booking_date = ?, check_in = ?,
        check_out = ?, adults = ?, children = ?, accommodation_pence = ?, cleaning_fee_pence = ?, cleaning_optional = ?,
        extras_pence = ?, nightly_pence = ?, status = ?, source = ?, notes = ?, updated_at = datetime('now')
       WHERE user_id = ? AND id = ?`,
    )
    .run(...bookingParams(b), userId, id);
  return res.changes > 0;
}

export function deleteBooking(userId: string, id: string): boolean {
  return getDb().prepare("DELETE FROM bookings WHERE user_id = ? AND id = ?").run(userId, id).changes > 0;
}

export function findBookingByReference(
  userId: string,
  propertyId: string,
  channel: Channel,
  reference: string,
): Booking | null {
  const r = getDb()
    .prepare("SELECT * FROM bookings WHERE user_id = ? AND property_id = ? AND channel = ? AND reference = ?")
    .get(userId, propertyId, channel, reference) as BookingRow | undefined;
  return r ? toBooking(r) : null;
}

/** Insert or update imported bookings in one transaction. Matching is by property + channel + reference. */
export function importBookings(
  userId: string,
  items: BookingInput[],
): { created: number; updated: number } {
  let created = 0;
  let updated = 0;
  const db = getDb();
  db.transaction(() => {
    for (const b of items) {
      const existing = b.reference ? findBookingByReference(userId, b.propertyId, b.channel, b.reference) : null;
      if (existing) {
        updateBooking(userId, existing.id, { ...b, notes: existing.notes || b.notes });
        updated++;
      } else {
        createBooking(userId, b);
        created++;
      }
    }
  })();
  return { created, updated };
}

/* ---------- expenses ---------- */

export interface Expense {
  id: string;
  propertyId: string | null;
  date: ISODate;
  category: string;
  description: string;
  amountPence: Pence;
}

export function listExpenses(userId: string, from?: ISODate, to?: ISODate): Expense[] {
  return (
    getDb()
      .prepare(
        `SELECT id, property_id AS propertyId, date, category, description, amount_pence AS amountPence
         FROM expenses WHERE user_id = ? AND date >= ? AND date <= ? ORDER BY date DESC`,
      )
      .all(userId, from ?? "0000-01-01", to ?? "9999-12-31") as Expense[]
  );
}

export function createExpense(userId: string, e: Omit<Expense, "id">): void {
  if (e.propertyId && !getProperty(userId, e.propertyId)) throw new Error("Property not found");
  getDb()
    .prepare(
      "INSERT INTO expenses (id, user_id, property_id, date, category, description, amount_pence) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .run(newId(), userId, e.propertyId, e.date, e.category, e.description, e.amountPence);
}

export function deleteExpense(userId: string, id: string): boolean {
  return getDb().prepare("DELETE FROM expenses WHERE user_id = ? AND id = ?").run(userId, id).changes > 0;
}

/* ---------- filings ---------- */

export interface Filing {
  propertyId: string;
  jurisdictionId: string;
  periodKey: string;
  levyDuePence: Pence;
  payablePence: Pence;
  filedAt: string | null;
  paidAt: string | null;
  reference: string | null;
}

export function listFilings(userId: string): Filing[] {
  return getDb()
    .prepare(
      `SELECT property_id AS propertyId, jurisdiction_id AS jurisdictionId, period_key AS periodKey,
        levy_due_pence AS levyDuePence, payable_pence AS payablePence, filed_at AS filedAt, paid_at AS paidAt, reference
       FROM filings WHERE user_id = ?`,
    )
    .all(userId) as Filing[];
}

export function recordFiling(
  userId: string,
  f: { propertyId: string; jurisdictionId: string; periodKey: string; levyDuePence: Pence; payablePence: Pence },
  action: "filed" | "paid" | "unfiled" | "unpaid",
  reference?: string | null,
): void {
  if (!getProperty(userId, f.propertyId)) throw new Error("Property not found");
  const db = getDb();
  db.prepare(
    `INSERT INTO filings (id, user_id, property_id, jurisdiction_id, period_key, levy_due_pence, payable_pence)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(property_id, jurisdiction_id, period_key)
     DO UPDATE SET levy_due_pence = excluded.levy_due_pence, payable_pence = excluded.payable_pence`,
  ).run(newId(), userId, f.propertyId, f.jurisdictionId, f.periodKey, f.levyDuePence, f.payablePence);
  const now = new Date().toISOString();
  const where = "user_id = ? AND property_id = ? AND jurisdiction_id = ? AND period_key = ?";
  const keys = [userId, f.propertyId, f.jurisdictionId, f.periodKey];
  if (action === "filed") db.prepare(`UPDATE filings SET filed_at = ?, reference = ? WHERE ${where}`).run(now, reference ?? null, ...keys);
  if (action === "unfiled") db.prepare(`UPDATE filings SET filed_at = NULL, paid_at = NULL WHERE ${where}`).run(...keys);
  if (action === "paid") db.prepare(`UPDATE filings SET paid_at = ?, filed_at = COALESCE(filed_at, ?) WHERE ${where}`).run(now, now, ...keys);
  if (action === "unpaid") db.prepare(`UPDATE filings SET paid_at = NULL WHERE ${where}`).run(...keys);
}

/* ---------- leads ---------- */

export function addLead(email: string, area: string | null, source = "landing"): "added" | "exists" {
  const res = getDb()
    .prepare("INSERT INTO leads (id, email, area, source) VALUES (?, ?, ?, ?) ON CONFLICT(email) DO NOTHING")
    .run(newId(), email.trim().toLowerCase(), area, source);
  return res.changes > 0 ? "added" : "exists";
}

/* ---------- contact form ---------- */

const CONTACT_PER_EMAIL_PER_HOUR = 3;
const CONTACT_TOTAL_PER_HOUR = 30;

/** Saves a message from the public contact form unless it's being spammed. */
export function addContactMessage(
  input: { name: string; email: string; message: string },
  now = new Date(),
): "saved" | "limited" {
  const db = getDb();
  const since = new Date(now.getTime() - 3_600_000).toISOString();
  const mine = db.prepare("SELECT COUNT(*) AS n FROM contact_messages WHERE email = ? AND created_at > ?").get(input.email.toLowerCase(), since) as { n: number };
  const all = db.prepare("SELECT COUNT(*) AS n FROM contact_messages WHERE created_at > ?").get(since) as { n: number };
  if (mine.n >= CONTACT_PER_EMAIL_PER_HOUR || all.n >= CONTACT_TOTAL_PER_HOUR) return "limited";
  db.prepare("INSERT INTO contact_messages (id, name, email, message, created_at) VALUES (?, ?, ?, ?, ?)").run(
    newId(),
    input.name,
    input.email.toLowerCase(),
    input.message,
    now.toISOString(),
  );
  return "saved";
}
