"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { READ_ONLY_MESSAGE } from "@/lib/billing/access";
import { canWrite } from "@/lib/billing/guard";
import { calculateLevy } from "@/lib/levy/engine";
import { parseBookingsCsv, type CsvFormat, type DateOrder, FORMAT_LABELS } from "@/lib/import/csv";
import {
  findBookingByReference,
  importBookings,
  listProperties,
  type BookingInput,
  type Property,
} from "@/lib/data/repo";

export interface ImportOptions {
  text: string;
  format: CsvFormat | "auto";
  dateOrder: DateOrder;
  /** A property id, or "match" to match each row's listing name to a property name. */
  propertyMode: string;
}

export interface PreviewRow {
  rowNumber: number;
  state: "new" | "update" | "error" | "skipped";
  propertyName: string | null;
  checkIn: string | null;
  checkOut: string | null;
  guestName: string | null;
  reference: string | null;
  status: string | null;
  accommodationPence: number;
  levyPence: number | null;
  messages: string[];
}

export interface PreviewResult {
  error?: string;
  formatLabel?: string;
  dateOrder?: "dmy" | "mdy";
  fileWarnings?: string[];
  rows?: PreviewRow[];
  counts?: { new: number; update: number; error: number; skipped: number };
  totalLevyPence?: number;
}

const MAX_ROWS = 5000;

function resolveProperty(mode: string, listing: string | null, properties: Property[]): Property | null {
  if (mode !== "match") return properties.find((p) => p.id === mode) ?? null;
  if (!listing) return null;
  const l = listing.trim().toLowerCase();
  return (
    properties.find((p) => p.name.trim().toLowerCase() === l) ??
    properties.find((p) => l.includes(p.name.trim().toLowerCase()) || p.name.trim().toLowerCase().includes(l)) ??
    null
  );
}

function analyse(userId: string, opts: ImportOptions) {
  const properties = listProperties(userId);
  if (!properties.length) return { error: "Add a property before importing bookings." } as const;
  if (opts.propertyMode !== "match" && !properties.some((p) => p.id === opts.propertyMode)) {
    return { error: "Choose which property these bookings are for." } as const;
  }
  if (!opts.text.trim()) return { error: "Choose a CSV file to import." } as const;

  const parsed = parseBookingsCsv(opts.text, { format: opts.format, dateOrder: opts.dateOrder });
  if (parsed.error) return { error: parsed.error } as const;
  if (parsed.rows.length > MAX_ROWS) return { error: `That file has more than ${MAX_ROWS} rows. Split it into smaller files.` } as const;

  const rows: PreviewRow[] = [];
  const toImport: BookingInput[] = [];
  const seen = new Set<string>();

  for (const r of parsed.rows) {
    const base: PreviewRow = {
      rowNumber: r.rowNumber,
      state: "error",
      propertyName: null,
      checkIn: r.booking?.checkIn ?? null,
      checkOut: r.booking?.checkOut ?? null,
      guestName: r.booking?.guestName ?? null,
      reference: r.booking?.reference ?? null,
      status: r.booking?.status ?? null,
      accommodationPence: r.booking?.accommodationPence ?? 0,
      levyPence: null,
      messages: [...r.errors, ...r.warnings],
    };
    if (r.skipped) {
      rows.push({ ...base, state: "skipped", messages: [r.skipped] });
      continue;
    }
    if (!r.booking) {
      rows.push(base);
      continue;
    }
    const property = resolveProperty(opts.propertyMode, r.booking.listing, properties);
    if (!property) {
      rows.push({
        ...base,
        messages: [`No property matches the listing “${r.booking.listing ?? "(blank)"}”. Rename a property to match, or import into one property.`, ...base.messages],
      });
      continue;
    }
    const dupKey = r.booking.reference ? `${property.id}|${r.booking.channel}|${r.booking.reference}` : null;
    if (dupKey && seen.has(dupKey)) {
      rows.push({ ...base, state: "skipped", propertyName: property.name, messages: ["Same reference appears earlier in this file."] });
      continue;
    }
    if (dupKey) seen.add(dupKey);

    const input: BookingInput = {
      propertyId: property.id,
      channel: r.booking.channel,
      reference: r.booking.reference,
      guestName: r.booking.guestName,
      bookingDate: r.booking.bookingDate,
      checkIn: r.booking.checkIn,
      checkOut: r.booking.checkOut,
      adults: r.booking.adults,
      children: r.booking.children,
      accommodationPence: r.booking.accommodationPence,
      cleaningFeePence: r.booking.cleaningFeePence,
      cleaningOptional: false,
      extrasPence: r.booking.extrasPence,
      nightlyPence: null,
      status: r.booking.status,
      source: "csv",
      notes: "",
    };
    const existing = r.booking.reference
      ? findBookingByReference(userId, property.id, r.booking.channel, r.booking.reference)
      : null;
    const levy = calculateLevy(input, property);
    rows.push({
      ...base,
      state: existing ? "update" : "new",
      propertyName: property.name,
      levyPence: levy.levyPence,
      messages: [...base.messages, ...levy.warnings.filter((w) => !base.messages.includes(w))],
    });
    toImport.push(input);
  }

  return { parsed, rows, toImport } as const;
}

export async function previewImport(opts: ImportOptions): Promise<PreviewResult> {
  const user = await requireUser();
  const a = analyse(user.id, opts);
  if ("error" in a) return { error: a.error };
  const counts = { new: 0, update: 0, error: 0, skipped: 0 };
  for (const r of a.rows) counts[r.state]++;
  return {
    formatLabel: FORMAT_LABELS[a.parsed.format!],
    dateOrder: a.parsed.dateOrder,
    fileWarnings: a.parsed.fileWarnings,
    rows: a.rows,
    counts,
    totalLevyPence: a.rows.reduce((s, r) => s + (r.levyPence ?? 0), 0),
  };
}

export async function commitImport(opts: ImportOptions): Promise<{ error?: string; created?: number; updated?: number }> {
  const user = await requireUser();
  if (!canWrite(user)) return { error: READ_ONLY_MESSAGE };
  const a = analyse(user.id, opts);
  if ("error" in a) return { error: a.error };
  if (!a.toImport.length) return { error: "There are no valid rows to import." };
  const res = importBookings(user.id, a.toImport);
  revalidatePath("/dashboard", "layout");
  return res;
}
