/**
 * Date helpers that work on plain ISO calendar dates ("YYYY-MM-DD").
 *
 * Levy and tax rules are about calendar days, not instants, so we never
 * use local time zones here: everything is done in UTC on date-only values.
 */

export type ISODate = string; // "YYYY-MM-DD"

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isISODate(value: unknown): value is ISODate {
  if (typeof value !== "string" || !ISO_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function toDate(iso: ISODate): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export function fromDate(d: Date): ISODate {
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: ISODate, days: number): ISODate {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return fromDate(d);
}

export function addMonths(iso: ISODate, months: number): ISODate {
  const d = toDate(iso);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return fromDate(d);
}

/** Whole days from a to b (b - a). */
export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86_400_000);
}

export function compareDates(a: ISODate, b: ISODate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function maxDate(a: ISODate, b: ISODate): ISODate {
  return a > b ? a : b;
}

export function minDate(a: ISODate, b: ISODate): ISODate {
  return a < b ? a : b;
}

/** Inclusive range check. */
export function isWithin(iso: ISODate, start: ISODate, end: ISODate): boolean {
  return iso >= start && iso <= end;
}

/** The nights of a stay, as the date of each night (check-in .. check-out minus one). */
export function nightsOf(checkIn: ISODate, checkOut: ISODate): ISODate[] {
  const n = diffDays(checkIn, checkOut);
  const out: ISODate[] = [];
  for (let i = 0; i < n; i++) out.push(addDays(checkIn, i));
  return out;
}

export function endOfMonth(iso: ISODate): ISODate {
  const d = toDate(iso);
  return fromDate(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)));
}

export function startOfMonth(iso: ISODate): ISODate {
  return `${iso.slice(0, 7)}-01`;
}

export function monthKey(iso: ISODate): string {
  return iso.slice(0, 7);
}

/** Today's date in the UK. Can be pinned with HOSTLEDGER_TODAY for demos and tests. */
export function todayUK(): ISODate {
  const pinned = process.env.HOSTLEDGER_TODAY;
  if (pinned && isISODate(pinned)) return pinned;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

const LONG = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const SHORT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

export function formatDate(iso: ISODate, style: "long" | "short" = "short"): string {
  return (style === "long" ? LONG : SHORT).format(toDate(iso));
}

export function formatMonth(isoOrMonth: string): string {
  const iso = isoOrMonth.length === 7 ? `${isoOrMonth}-01` : isoOrMonth;
  return MONTH.format(toDate(iso));
}

/**
 * Parse loose date strings found in CSV exports and emails.
 * Accepts ISO, DD/MM/YYYY (default for UK), MM/DD/YYYY (when `preferUS`),
 * and "12 March 2027" / "Fri, 12 Mar 2027" style text.
 */
export function parseLooseDate(input: string, opts: { preferUS?: boolean } = {}): ISODate | null {
  const s = input.trim();
  if (!s) return null;
  if (isISODate(s.slice(0, 10)) && /^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);

  const slash = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (slash) {
    let a = Number(slash[1]);
    let b = Number(slash[2]);
    let y = Number(slash[3]);
    if (y < 100) y += 2000;
    let day: number;
    let month: number;
    if (a > 12) {
      day = a;
      month = b;
    } else if (b > 12) {
      month = a;
      day = b;
    } else if (opts.preferUS) {
      month = a;
      day = b;
    } else {
      day = a;
      month = b;
    }
    [a, b] = [day, month];
    const iso = `${y}-${String(b).padStart(2, "0")}-${String(a).padStart(2, "0")}`;
    return isISODate(iso) ? iso : null;
  }

  const months = [
    "jan", "feb", "mar", "apr", "may", "jun",
    "jul", "aug", "sep", "oct", "nov", "dec",
  ];
  const text = s
    .toLowerCase()
    .replace(/(\d)(st|nd|rd|th)\b/g, "$1")
    .replace(/,/g, " ");
  const dayFirst = text.match(/(\d{1,2})\s+([a-z]{3,9})\.?\s+(\d{4})/);
  const monthFirst = text.match(/([a-z]{3,9})\.?\s+(\d{1,2})\s+(\d{4})/);
  const m = dayFirst
    ? { day: dayFirst[1], mon: dayFirst[2], year: dayFirst[3] }
    : monthFirst
      ? { day: monthFirst[2], mon: monthFirst[1], year: monthFirst[3] }
      : null;
  if (m) {
    const idx = months.indexOf(m.mon.slice(0, 3));
    if (idx >= 0) {
      const iso = `${m.year}-${String(idx + 1).padStart(2, "0")}-${m.day.padStart(2, "0")}`;
      return isISODate(iso) ? iso : null;
    }
  }
  return null;
}
