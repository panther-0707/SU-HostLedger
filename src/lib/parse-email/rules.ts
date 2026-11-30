import { addDays, diffDays, isISODate, parseLooseDate, type ISODate } from "@/lib/dates";
import { parseMoney, type Pence } from "@/lib/money";
import type { Channel } from "@/lib/import/csv";

export interface ParsedEmailBooking {
  channel: Channel | null;
  reference: string | null;
  guestName: string | null;
  bookingDate: ISODate | null;
  checkIn: ISODate | null;
  checkOut: ISODate | null;
  adults: number | null;
  children: number | null;
  accommodationPence: Pence | null;
  cleaningFeePence: Pence | null;
  totalPence: Pence | null;
}

export interface EmailParseResult {
  booking: ParsedEmailBooking;
  missing: (keyof ParsedEmailBooking)[];
  notes: string[];
  source: "rules" | "ai";
}

const MONTHS = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const WEEKDAY = "(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\\.?,?\\s+";

const DATE_PATTERNS: RegExp[] = [
  /\b\d{4}-\d{2}-\d{2}\b/,
  /\b\d{1,2}[/.]\d{1,2}[/.]\d{2,4}\b/,
  new RegExp(`(?:${WEEKDAY})?\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTHS})\\.?,?\\s+\\d{4}`, "i"),
  new RegExp(`(?:${WEEKDAY})?\\b(?:${MONTHS})\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4}`, "i"),
];

const YEARLESS = [
  new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS})\\b`, "i"),
  new RegExp(`\\b(${MONTHS})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, "i"),
];

/** Find the first date in a piece of text. Dates without a year take the next one on or after `ref`. */
export function findDate(text: string, ref: ISODate): ISODate | null {
  for (const re of DATE_PATTERNS) {
    const m = text.match(re);
    if (m) {
      const d = parseLooseDate(m[0]);
      if (d) return d;
    }
  }
  for (const [i, re] of YEARLESS.entries()) {
    const m = text.match(re);
    if (!m) continue;
    const day = i === 0 ? m[1] : m[2];
    const mon = i === 0 ? m[2] : m[1];
    for (const year of [Number(ref.slice(0, 4)), Number(ref.slice(0, 4)) + 1]) {
      const d = parseLooseDate(`${day} ${mon} ${year}`);
      if (d && d >= addDays(ref, -7)) return d;
    }
  }
  return null;
}

function lineAfter(text: string, label: RegExp): string | null {
  const m = text.match(label);
  if (!m || m.index === undefined) return null;
  return text.slice(m.index + m[0].length, m.index + m[0].length + 80);
}

function amountAfter(text: string, label: RegExp): Pence | null {
  const after = lineAfter(text, label);
  if (!after) return null;
  const m = after.match(/(?:£|GBP\s*)?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(?:GBP)?/i);
  return m ? parseMoney(m[1]) : null;
}

export function parseBookingEmailWithRules(raw: string, ref: ISODate): EmailParseResult {
  const text = raw.replace(/\r/g, "").replace(/[ \t]+/g, " ");
  const lower = text.toLowerCase();
  const notes: string[] = [];

  const channel: Channel | null = lower.includes("airbnb")
    ? "airbnb"
    : lower.includes("booking.com")
      ? "booking_com"
      : lower.includes("vrbo")
        ? "vrbo"
        : null;

  const reference =
    text.match(/confirmation code[:\s]*\n?\s*([A-Z0-9]{6,12})\b/i)?.[1] ??
    text.match(/booking (?:number|reference|id|no\.?)[:\s#]*\n?\s*([0-9A-Z][0-9A-Z-]{4,})/i)?.[1] ??
    text.match(/reservation (?:number|code|id)[:\s#]*\n?\s*([0-9A-Z][0-9A-Z-]{4,})/i)?.[1] ??
    null;

  const guestName =
    text.match(/[Gg]uest [Nn]ame[:\s]*\n?\s*([A-Z][A-Za-z'’-]+(?: [A-Z][A-Za-z'’-]+){0,3})/)?.[1] ??
    text.match(/\b([A-Z][a-z'’-]+(?: [A-Z][a-z'’-]+)?) arrives\b/)?.[1] ??
    text.match(/(?:reservation|booking) (?:confirmed )?for ([A-Z][a-z'’-]+(?: [A-Z][a-z'’-]+){0,2})/)?.[1] ??
    null;

  let checkIn: ISODate | null = null;
  let checkOut: ISODate | null = null;
  const inLine = lineAfter(text, /check[- ]?in(?: date)?[:\s]*/i);
  const outLine = lineAfter(text, /check[- ]?out(?: date)?[:\s]*|checkout[:\s]*/i);
  if (inLine) checkIn = findDate(inLine, ref);
  if (outLine) checkOut = findDate(outLine, checkIn ?? ref);

  if (!checkIn || !checkOut) {
    const range = text.match(new RegExp(`(\\d{1,2})\\s*[–—-]\\s*(\\d{1,2})\\s+(${MONTHS})\\.?,?\\s+(\\d{4})`, "i"));
    if (range) {
      checkIn = parseLooseDate(`${range[1]} ${range[3]} ${range[4]}`);
      checkOut = parseLooseDate(`${range[2]} ${range[3]} ${range[4]}`);
    }
  }

  const nightsMatch = text.match(/(\d{1,3})\s+nights?\b/i);
  const nights = nightsMatch ? Number(nightsMatch[1]) : null;
  if (checkIn && !checkOut && nights) {
    checkOut = addDays(checkIn, nights);
    notes.push(`Check-out worked out from ${nights} nights.`);
  }
  if (checkIn && checkOut && diffDays(checkIn, checkOut) <= 0) {
    notes.push("The dates found don't make sense (check-out before check-in), so they were left blank.");
    checkIn = null;
    checkOut = null;
  }

  const adults = text.match(/(\d{1,2})\s+adults?\b/i);
  const children = text.match(/(\d{1,2})\s+(?:children|child|kids?)\b/i);
  const guests = text.match(/(\d{1,2})\s+guests?\b/i);

  let accommodation: Pence | null = null;
  const perNight = text.match(/£\s?(\d[\d,]*(?:\.\d{1,2})?)\s*[x×]\s*(\d{1,3})\s*nights?/i);
  if (perNight) {
    const each = parseMoney(perNight[1]);
    if (each !== null) accommodation = each * Number(perNight[2]);
  }
  accommodation ??=
    amountAfter(text, /(?:accommodation|room total|room price|stay total|nightly total)[:\s]*/i);

  const cleaning = amountAfter(text, /cleaning fee[:\s]*/i);
  const serviceFee = amountAfter(text, /(?:guest )?service fee[:\s]*/i);
  const total =
    amountAfter(text, /total(?: price)?(?: \(gbp\))?[:\s]*/i) ?? amountAfter(text, /amount paid[:\s]*/i);

  if (accommodation === null && total !== null) {
    accommodation = total - (cleaning ?? 0) - (serviceFee ?? 0);
    notes.push("The accommodation price was worked out from the total minus fees. Check it.");
  }

  const bookedOnLine = lineAfter(text, /(?:booked on|date booked|booking date)[:\s]*/i);
  let bookingDate = bookedOnLine ? findDate(bookedOnLine, addDays(ref, -400)) : null;
  if (!bookingDate) {
    bookingDate = ref;
    notes.push("No booking date in the email, so today's date was used (confirmation emails arrive when the booking is made).");
  }

  const booking: ParsedEmailBooking = {
    channel,
    reference,
    guestName: guestName?.trim() ?? null,
    bookingDate: isISODate(bookingDate) ? bookingDate : null,
    checkIn,
    checkOut,
    adults: adults ? Number(adults[1]) : guests ? Number(guests[1]) : null,
    children: children ? Number(children[1]) : adults || guests ? 0 : null,
    accommodationPence: accommodation,
    cleaningFeePence: cleaning,
    totalPence: total,
  };

  const required: (keyof ParsedEmailBooking)[] = ["checkIn", "checkOut", "adults", "accommodationPence"];
  return { booking, missing: required.filter((k) => booking[k] === null), notes, source: "rules" };
}
