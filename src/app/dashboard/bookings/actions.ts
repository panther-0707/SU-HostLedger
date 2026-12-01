"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { READ_ONLY_MESSAGE } from "@/lib/billing/access";
import { canWrite } from "@/lib/billing/guard";
import { diffDays, isISODate } from "@/lib/dates";
import { parseMoney } from "@/lib/money";
import { createBooking, deleteBooking, getProperty, updateBooking, type BookingInput } from "@/lib/data/repo";

export interface BookingFormState {
  error?: string;
  fieldErrors?: Record<string, string>;
}

const money = (label: string, required = false) =>
  z.string().transform((v, ctx) => {
    if (!v.trim()) {
      if (required) ctx.addIssue({ code: "custom", message: `Enter the ${label}.` });
      return 0;
    }
    const p = parseMoney(v);
    if (p === null || p < 0) {
      ctx.addIssue({ code: "custom", message: `Enter the ${label} as an amount, like 120.00.` });
      return 0;
    }
    return p;
  });

const date = (label: string, required = true) =>
  z
    .string()
    .trim()
    .refine((v) => (!v && !required) || isISODate(v), `Enter a valid ${label}.`)
    .transform((v) => (v ? v : null));

const schema = z
  .object({
    propertyId: z.string().min(1, "Choose a property."),
    channel: z.enum(["airbnb", "booking_com", "vrbo", "direct", "other"]),
    reference: z.string().trim().max(60).transform((v) => (v ? v : null)),
    guestName: z.string().trim().max(120).transform((v) => (v ? v : null)),
    bookingDate: date("booking date", false),
    checkIn: date("check-in date"),
    checkOut: date("check-out date"),
    adults: z.coerce.number().int("Use a whole number.").min(0).max(100),
    children: z.coerce.number().int("Use a whole number.").min(0).max(100),
    accommodationPence: money("accommodation price", true),
    cleaningFeePence: money("cleaning fee"),
    cleaningOptional: z.boolean(),
    extrasPence: money("extras amount"),
    nightly: z.string().trim(),
    status: z.enum(["confirmed", "cancelled", "no_show"]),
    notes: z.string().trim().max(1000),
  })
  .superRefine((v, ctx) => {
    if (v.checkIn && v.checkOut && diffDays(v.checkIn, v.checkOut) <= 0) {
      ctx.addIssue({ code: "custom", path: ["checkOut"], message: "Check-out must be after check-in." });
    }
    if (v.checkIn && v.checkOut && diffDays(v.checkIn, v.checkOut) > 365) {
      ctx.addIssue({ code: "custom", path: ["checkOut"], message: "Stays longer than a year aren't supported." });
    }
    if (v.adults + v.children === 0) {
      ctx.addIssue({ code: "custom", path: ["adults"], message: "Add at least one guest." });
    }
  });

function parseNightly(raw: string, nights: number): { value: number[] | null; error?: string } {
  if (!raw) return { value: null };
  const parts = raw.split(/[,\n;]+/).map((s) => s.trim()).filter(Boolean);
  const values = parts.map((p) => parseMoney(p));
  if (values.some((v) => v === null || v < 0)) return { value: null, error: "Nightly prices must be amounts separated by commas." };
  if (values.length !== nights) return { value: null, error: `Enter one price per night (${nights} nights).` };
  return { value: values as number[] };
}

export async function saveBooking(
  bookingId: string | null,
  _prev: BookingFormState,
  formData: FormData,
): Promise<BookingFormState> {
  const user = await requireUser();
  if (!bookingId && !canWrite(user)) return { error: READ_ONLY_MESSAGE };
  const get = (k: string) => String(formData.get(k) ?? "");
  const parsed = schema.safeParse({
    propertyId: get("propertyId"),
    channel: get("channel") || "direct",
    reference: get("reference"),
    guestName: get("guestName"),
    bookingDate: get("bookingDate"),
    checkIn: get("checkIn"),
    checkOut: get("checkOut"),
    adults: get("adults") || "0",
    children: get("children") || "0",
    accommodationPence: get("accommodation"),
    cleaningFeePence: get("cleaningFee"),
    cleaningOptional: formData.get("cleaningOptional") === "on",
    extrasPence: get("extras"),
    nightly: get("nightly"),
    status: get("status") || "confirmed",
    notes: get("notes"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { error: "Check the highlighted fields.", fieldErrors };
  }
  const v = parsed.data;
  if (!getProperty(user.id, v.propertyId)) return { error: "Choose one of your properties.", fieldErrors: { propertyId: "Choose a property." } };

  const nightly = parseNightly(v.nightly, diffDays(v.checkIn!, v.checkOut!));
  if (nightly.error) return { error: "Check the highlighted fields.", fieldErrors: { nightly: nightly.error } };
  if (nightly.value) {
    const sum = nightly.value.reduce((a, b) => a + b, 0);
    if (sum !== v.accommodationPence) {
      return {
        error: "Check the highlighted fields.",
        fieldErrors: { nightly: "The nightly prices must add up to the accommodation price." },
      };
    }
  }

  const input: BookingInput = {
    propertyId: v.propertyId,
    channel: v.channel,
    reference: v.reference,
    guestName: v.guestName,
    bookingDate: v.bookingDate,
    checkIn: v.checkIn!,
    checkOut: v.checkOut!,
    adults: v.adults,
    children: v.children,
    accommodationPence: v.accommodationPence,
    cleaningFeePence: v.cleaningFeePence,
    cleaningOptional: v.cleaningOptional,
    extrasPence: v.extrasPence,
    nightlyPence: nightly.value,
    status: v.status,
    source: (get("source") as BookingInput["source"]) || "manual",
    notes: v.notes,
  };

  try {
    if (bookingId) {
      if (!updateBooking(user.id, bookingId, input)) return { error: "That booking no longer exists." };
    } else {
      createBooking(user.id, input);
    }
  } catch (e) {
    if (e instanceof Error && /UNIQUE/.test(e.message)) {
      return { error: "You already have a booking with that reference for this property and channel.", fieldErrors: { reference: "Already used." } };
    }
    throw e;
  }
  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/bookings?saved=1&property=${v.propertyId}`);
}

export async function removeBooking(bookingId: string): Promise<void> {
  const user = await requireUser();
  deleteBooking(user.id, bookingId);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/bookings?deleted=1");
}
