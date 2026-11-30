import Papa from "papaparse";
import { diffDays, isISODate, parseLooseDate, addDays, type ISODate } from "@/lib/dates";
import { parseMoney, type Pence } from "@/lib/money";
import type { BookingStatus } from "@/lib/levy/types";

export type Channel = "airbnb" | "booking_com" | "vrbo" | "direct" | "other";

export const CHANNEL_LABELS: Record<Channel, string> = {
  airbnb: "Airbnb",
  booking_com: "Booking.com",
  vrbo: "Vrbo",
  direct: "Direct",
  other: "Other",
};

export type CsvFormat = "hostledger" | "airbnb_reservations" | "airbnb_transactions" | "booking_com";

export const FORMAT_LABELS: Record<CsvFormat, string> = {
  hostledger: "HostLedger template",
  airbnb_reservations: "Airbnb reservations export",
  airbnb_transactions: "Airbnb transaction history",
  booking_com: "Booking.com reservations export",
};

export type DateOrder = "auto" | "dmy" | "mdy";

export interface ImportedBooking {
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
  extrasPence: Pence;
  status: BookingStatus;
  listing: string | null;
}

export interface ParsedRow {
  rowNumber: number;
  booking: ImportedBooking | null;
  errors: string[];
  warnings: string[];
  skipped?: string;
}

export interface ParseResult {
  format: CsvFormat | null;
  dateOrder: "dmy" | "mdy";
  rows: ParsedRow[];
  fileWarnings: string[];
  error?: string;
}

/** "# of adults" -> "ofadults", "Check-in" -> "checkin" */
export function normaliseHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, "");
}

type Row = Record<string, string>;

function pick(row: Row, ...keys: string[]): string {
  for (const k of keys) {
    const v = row[normaliseHeader(k)];
    if (v !== undefined && v.trim() !== "") return v.trim();
  }
  return "";
}

export function detectFormat(headers: string[]): CsvFormat | null {
  const h = new Set(headers.map(normaliseHeader));
  if (h.has("checkin") && h.has("checkout") && h.has("accommodationamount")) return "hostledger";
  if (h.has("booknumber") || (h.has("bookedon") && h.has("checkin"))) return "booking_com";
  if (h.has("confirmationcode") && h.has("type") && (h.has("grossearnings") || h.has("amount"))) return "airbnb_transactions";
  if (h.has("confirmationcode") && h.has("startdate")) return "airbnb_reservations";
  return null;
}

function toInt(s: string, fallback = 0): number {
  const n = parseInt(s.replace(/[^0-9-]/g, ""), 10);
  return Number.isFinite(n) ? n : fallback;
}

function mapStatus(raw: string): BookingStatus {
  const s = raw.toLowerCase();
  if (s.includes("no show") || s.includes("no_show") || s.includes("noshow")) return "no_show";
  if (s.includes("cancel")) return "cancelled";
  return "confirmed";
}

function mapChannel(raw: string): Channel {
  const s = raw.toLowerCase();
  if (s.includes("airbnb")) return "airbnb";
  if (s.includes("booking")) return "booking_com";
  if (s.includes("vrbo") || s.includes("homeaway")) return "vrbo";
  if (s.includes("direct") || s.includes("website") || s.includes("phone")) return "direct";
  return "other";
}

const DATE_FIELDS: Record<CsvFormat, string[]> = {
  hostledger: ["booking_date", "check_in", "check_out"],
  airbnb_reservations: ["Start date", "End date", "Booked"],
  airbnb_transactions: ["Start date", "Booking date", "Date"],
  booking_com: ["Check-in", "Check-out", "Booked on"],
};

/** Decide whether ambiguous 01/02/2027 dates are day-first or month-first. */
export function detectDateOrder(rows: Row[], format: CsvFormat): "dmy" | "mdy" | null {
  let dmy = 0;
  let mdy = 0;
  for (const row of rows) {
    for (const f of DATE_FIELDS[format]) {
      const v = pick(row, f);
      const m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{2,4}/);
      if (!m) continue;
      if (Number(m[1]) > 12) dmy++;
      if (Number(m[2]) > 12) mdy++;
    }
  }
  if (dmy && !mdy) return "dmy";
  if (mdy && !dmy) return "mdy";
  return null;
}

function parseRow(row: Row, format: CsvFormat, preferUS: boolean): Omit<ParsedRow, "rowNumber"> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const d = (v: string) => (v ? parseLooseDate(v.split(/\s+\d{1,2}:\d{2}/)[0], { preferUS }) : null);
  const money = (v: string) => (v ? (parseMoney(v) ?? NaN) : 0);

  let channel: Channel = "other";
  let reference = "";
  let guestName = "";
  let bookingDate: ISODate | null = null;
  let checkIn: ISODate | null = null;
  let checkOut: ISODate | null = null;
  let adults = 0;
  let children = 0;
  let accommodation = 0;
  let cleaning = 0;
  let extras = 0;
  let status: BookingStatus = "confirmed";
  let listing = "";

  switch (format) {
    case "hostledger": {
      channel = mapChannel(pick(row, "channel") || "direct");
      reference = pick(row, "reference");
      guestName = pick(row, "guest_name");
      bookingDate = d(pick(row, "booking_date"));
      checkIn = d(pick(row, "check_in"));
      checkOut = d(pick(row, "check_out"));
      adults = toInt(pick(row, "adults"), 1);
      children = toInt(pick(row, "children"));
      accommodation = money(pick(row, "accommodation_amount"));
      cleaning = money(pick(row, "cleaning_fee"));
      extras = money(pick(row, "extras_amount"));
      status = mapStatus(pick(row, "status") || "confirmed");
      listing = pick(row, "property", "listing");
      break;
    }
    case "airbnb_reservations": {
      channel = "airbnb";
      reference = pick(row, "Confirmation code");
      guestName = pick(row, "Guest name", "Guest");
      bookingDate = d(pick(row, "Booked", "Booking date"));
      checkIn = d(pick(row, "Start date"));
      checkOut = d(pick(row, "End date"));
      if (checkIn && !checkOut) {
        const n = toInt(pick(row, "# of nights", "Nights"));
        if (n > 0) checkOut = addDays(checkIn, n);
      }
      adults = toInt(pick(row, "# of adults", "Adults"), 1);
      children = toInt(pick(row, "# of children", "Children")) + toInt(pick(row, "# of infants", "Infants"));
      accommodation = money(pick(row, "Earnings", "Total payout", "Amount"));
      status = mapStatus(pick(row, "Status"));
      listing = pick(row, "Listing");
      break;
    }
    case "airbnb_transactions": {
      const type = pick(row, "Type").toLowerCase();
      if (type && type !== "reservation") {
        return { booking: null, errors: [], warnings: [], skipped: `${pick(row, "Type")} line, not a reservation` };
      }
      channel = "airbnb";
      reference = pick(row, "Confirmation code");
      guestName = pick(row, "Guest");
      bookingDate = d(pick(row, "Booking date"));
      checkIn = d(pick(row, "Start date"));
      const nights = toInt(pick(row, "Nights"));
      checkOut = d(pick(row, "End date")) ?? (checkIn && nights > 0 ? addDays(checkIn, nights) : null);
      adults = toInt(pick(row, "Guests", "Adults"), 0);
      cleaning = money(pick(row, "Cleaning fee"));
      const gross = money(pick(row, "Gross earnings"));
      accommodation = gross ? gross - (Number.isNaN(cleaning) ? 0 : cleaning) : money(pick(row, "Amount"));
      listing = pick(row, "Listing");
      if (!adults) warnings.push("No guest count in this export; add it if your area charges per person.");
      break;
    }
    case "booking_com": {
      channel = "booking_com";
      reference = pick(row, "Book number", "Reservation number");
      guestName = pick(row, "Guest name(s)", "Guest name", "Booked by");
      bookingDate = d(pick(row, "Booked on"));
      checkIn = d(pick(row, "Check-in"));
      checkOut = d(pick(row, "Check-out"));
      const persons = toInt(pick(row, "Persons", "People"), 0);
      adults = toInt(pick(row, "Adults"), 0);
      children = toInt(pick(row, "Children"), 0);
      if (!adults && persons) adults = Math.max(persons - children, 0);
      accommodation = money(pick(row, "Price", "Total price"));
      status = mapStatus(pick(row, "Status"));
      listing = pick(row, "Unit type", "Property name");
      break;
    }
  }

  if (!checkIn) errors.push("Missing or unreadable check-in date.");
  if (!checkOut) errors.push("Missing or unreadable check-out date.");
  if (checkIn && checkOut && diffDays(checkIn, checkOut) <= 0) errors.push("Check-out is not after check-in.");
  if (Number.isNaN(accommodation)) errors.push("Accommodation amount isn't a number.");
  if (Number.isNaN(cleaning)) errors.push("Cleaning fee isn't a number.");
  if (Number.isNaN(extras)) errors.push("Extras amount isn't a number.");
  if (accommodation < 0) errors.push("Accommodation amount is negative.");
  if (!bookingDate) warnings.push("No booking date, so it will be treated as liable.");
  if (format === "airbnb_reservations") {
    warnings.push("Airbnb's Earnings column is your payout after Airbnb's fee. Check it against the guest's accommodation price.");
  }

  if (errors.length || !checkIn || !checkOut) return { booking: null, errors, warnings };
  return {
    booking: {
      channel,
      reference: reference || null,
      guestName: guestName || null,
      bookingDate: bookingDate && isISODate(bookingDate) ? bookingDate : null,
      checkIn,
      checkOut,
      adults,
      children,
      accommodationPence: accommodation,
      cleaningFeePence: cleaning,
      extrasPence: extras,
      status,
      listing: listing || null,
    },
    errors,
    warnings,
  };
}

export function parseBookingsCsv(
  text: string,
  opts: { format?: CsvFormat | "auto"; dateOrder?: DateOrder } = {},
): ParseResult {
  const parsed = Papa.parse<Row>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: normaliseHeader,
  });
  const headers = parsed.meta.fields ?? [];
  if (!headers.length || !parsed.data.length) {
    return { format: null, dateOrder: "dmy", rows: [], fileWarnings: [], error: "The file is empty or has no header row." };
  }

  const format = opts.format && opts.format !== "auto" ? opts.format : detectFormat(headers);
  if (!format) {
    return {
      format: null,
      dateOrder: "dmy",
      rows: [],
      fileWarnings: [],
      error:
        "We couldn't recognise this file. Use an Airbnb or Booking.com export, or download the HostLedger template.",
    };
  }

  const fileWarnings: string[] = [];
  let dateOrder: "dmy" | "mdy";
  if (opts.dateOrder && opts.dateOrder !== "auto") {
    dateOrder = opts.dateOrder;
  } else {
    const detected = detectDateOrder(parsed.data, format);
    dateOrder = detected ?? "dmy";
    if (!detected) {
      fileWarnings.push("Dates like 03/04/2027 were read as day/month/year. Switch the date format if that's wrong.");
    }
  }

  const rows = parsed.data.map((row, i) => ({ rowNumber: i + 2, ...parseRow(row, format, dateOrder === "mdy") }));
  return { format, dateOrder, rows, fileWarnings };
}

export const TEMPLATE_HEADERS = [
  "property",
  "channel",
  "reference",
  "guest_name",
  "booking_date",
  "check_in",
  "check_out",
  "adults",
  "children",
  "accommodation_amount",
  "cleaning_fee",
  "extras_amount",
  "status",
];

export function templateCsv(): string {
  return [
    TEMPLATE_HEADERS.join(","),
    "Leith Flat,direct,PHONE-001,Jane Smith,2026-11-02,2026-12-18,2026-12-21,2,0,360.00,45.00,0,confirmed",
    "Leith Flat,airbnb,HM4KX2,Tom Lee,2026-10-15,2027-01-03,2027-01-10,2,1,910.00,45.00,30.00,confirmed",
  ].join("\n");
}
