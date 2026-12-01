"use client";

import { useActionState, useMemo, useState } from "react";
import { Button, Checkbox, Field, FormMessage, Input, Select, Textarea } from "@/components/ui";
import { calculateLevy } from "@/lib/levy/engine";
import { getJurisdiction } from "@/lib/levy/jurisdictions";
import type { BookingStatus, PropertyContext } from "@/lib/levy/types";
import { diffDays, isISODate } from "@/lib/dates";
import { formatGBP, parseMoney } from "@/lib/money";
import { CHANNEL_LABELS } from "@/lib/import/csv";
import { saveBooking, type BookingFormState } from "./actions";
import type { BookingFormValues } from "./booking-values";

export interface BookingFormProperty extends PropertyContext {
  id: string;
  name: string;
}

export function BookingForm({
  bookingId,
  properties,
  initial,
}: {
  bookingId?: string;
  properties: BookingFormProperty[];
  initial: BookingFormValues;
}) {
  const [state, action, pending] = useActionState<BookingFormState, FormData>(
    saveBooking.bind(null, bookingId ?? null),
    {},
  );
  const [v, setV] = useState(initial);
  const set = <K extends keyof BookingFormValues>(k: K, val: BookingFormValues[K]) => setV((s) => ({ ...s, [k]: val }));
  const fe = state.fieldErrors ?? {};

  const property = properties.find((p) => p.id === v.propertyId);
  const preview = useMemo(() => {
    if (!property || !isISODate(v.checkIn) || !isISODate(v.checkOut) || diffDays(v.checkIn, v.checkOut) <= 0) return null;
    const nightly = v.nightly
      .split(/[,\n;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => parseMoney(s));
    try {
      return calculateLevy(
        {
          checkIn: v.checkIn,
          checkOut: v.checkOut,
          bookingDate: isISODate(v.bookingDate) ? v.bookingDate : null,
          adults: Number(v.adults) || 0,
          children: Number(v.children) || 0,
          accommodationPence: parseMoney(v.accommodation) ?? 0,
          cleaningFeePence: parseMoney(v.cleaningFee) ?? 0,
          cleaningOptional: v.cleaningOptional,
          extrasPence: parseMoney(v.extras) ?? 0,
          nightlyPence: nightly.length && nightly.every((n) => n !== null) ? (nightly as number[]) : null,
          status: v.status,
        },
        property,
      );
    } catch {
      return null;
    }
  }, [property, v]);

  const nights = isISODate(v.checkIn) && isISODate(v.checkOut) ? diffDays(v.checkIn, v.checkOut) : 0;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <form action={action} className="flex flex-col gap-8">
        {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
        <input type="hidden" name="source" value={v.source ?? "manual"} />

        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 font-display text-lg font-semibold">Stay</legend>
          <Field label="Property" htmlFor="propertyId" error={fe.propertyId} className="sm:col-span-2">
            <Select id="propertyId" name="propertyId" value={v.propertyId} onChange={(e) => set("propertyId", e.target.value)} required>
              <option value="" disabled>
                Choose a property
              </option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Check-in" htmlFor="checkIn" error={fe.checkIn}>
            <Input id="checkIn" name="checkIn" type="date" value={v.checkIn} onChange={(e) => set("checkIn", e.target.value)} required />
          </Field>
          <Field label="Check-out" htmlFor="checkOut" error={fe.checkOut} hint={nights > 0 ? `${nights} night${nights === 1 ? "" : "s"}` : undefined}>
            <Input id="checkOut" name="checkOut" type="date" value={v.checkOut} onChange={(e) => set("checkOut", e.target.value)} required />
          </Field>
          <Field label="Adults" htmlFor="adults" error={fe.adults}>
            <Input id="adults" name="adults" type="number" min={0} max={100} value={v.adults} onChange={(e) => set("adults", Number(e.target.value))} />
          </Field>
          <Field label="Children (under 18)" htmlFor="children" error={fe.children}>
            <Input id="children" name="children" type="number" min={0} max={100} value={v.children} onChange={(e) => set("children", Number(e.target.value))} />
          </Field>
          <Field label="Status" htmlFor="status" error={fe.status}>
            <Select id="status" name="status" value={v.status} onChange={(e) => set("status", e.target.value as BookingStatus)}>
              <option value="confirmed">Confirmed</option>
              <option value="cancelled">Cancelled</option>
              <option value="no_show">No-show</option>
            </Select>
          </Field>
          <Field
            label="Date booked"
            htmlFor="bookingDate"
            error={fe.bookingDate}
            hint="Decides whether early bookings are exempt."
          >
            <Input id="bookingDate" name="bookingDate" type="date" value={v.bookingDate} onChange={(e) => set("bookingDate", e.target.value)} />
          </Field>
        </fieldset>

        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 font-display text-lg font-semibold">Price</legend>
          <Field label="Accommodation price (£)" htmlFor="accommodation" error={fe.accommodationPence} hint="For the nights only. Leave out cleaning, extras and any levy." className="sm:col-span-2">
            <Input id="accommodation" name="accommodation" inputMode="decimal" value={v.accommodation} onChange={(e) => set("accommodation", e.target.value)} required placeholder="480.00" />
          </Field>
          <Field label="Cleaning fee (£)" htmlFor="cleaningFee" error={fe.cleaningFeePence}>
            <Input id="cleaningFee" name="cleaningFee" inputMode="decimal" value={v.cleaningFee} onChange={(e) => set("cleaningFee", e.target.value)} placeholder="0.00" />
          </Field>
          <Field label="Extras (£)" htmlFor="extras" error={fe.extrasPence} hint="Breakfast, parking, late check-out. Not levied.">
            <Input id="extras" name="extras" inputMode="decimal" value={v.extras} onChange={(e) => set("extras", e.target.value)} placeholder="0.00" />
          </Field>
          <div className="sm:col-span-2">
            <Checkbox
              name="cleaningOptional"
              label="The guest could opt out of cleaning"
              hint="Optional cleaning isn't part of the levy base; mandatory cleaning is."
              checked={v.cleaningOptional}
              onChange={(e) => set("cleaningOptional", e.target.checked)}
            />
          </div>
          <Field
            label="Nightly prices (optional)"
            htmlFor="nightly"
            error={fe.nightly}
            hint="If prices vary by night, list them separated by commas. Levies with a night cap use the real value of the capped nights."
            className="sm:col-span-2"
          >
            <Input id="nightly" name="nightly" value={v.nightly} onChange={(e) => set("nightly", e.target.value)} placeholder="150, 150, 120, 120" />
          </Field>
        </fieldset>

        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 font-display text-lg font-semibold">Booking details</legend>
          <Field label="Channel" htmlFor="channel" error={fe.channel}>
            <Select id="channel" name="channel" value={v.channel} onChange={(e) => set("channel", e.target.value)}>
              {Object.entries(CHANNEL_LABELS).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Reference" htmlFor="reference" error={fe.reference} hint="The confirmation code. Stops duplicates when you import.">
            <Input id="reference" name="reference" value={v.reference} onChange={(e) => set("reference", e.target.value)} />
          </Field>
          <Field label="Guest name" htmlFor="guestName" error={fe.guestName} className="sm:col-span-2">
            <Input id="guestName" name="guestName" value={v.guestName} onChange={(e) => set("guestName", e.target.value)} autoComplete="off" />
          </Field>
          <Field label="Notes" htmlFor="notes" error={fe.notes} className="sm:col-span-2">
            <Textarea id="notes" name="notes" rows={3} value={v.notes} onChange={(e) => set("notes", e.target.value)} />
          </Field>
        </fieldset>

        <div>
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Saving…" : bookingId ? "Save booking" : "Add booking"}
          </Button>
        </div>
      </form>

      <aside className="lg:sticky lg:top-6 lg:self-start" aria-live="polite">
        <div className="rounded-lg border border-ink bg-surface p-5">
          <h2 className="font-display text-lg font-semibold">Levy on this booking</h2>
          {!property ? (
            <p className="mt-2 text-sm text-muted">Choose a property to see the levy.</p>
          ) : !preview ? (
            <p className="mt-2 text-sm text-muted">Enter the dates to work it out.</p>
          ) : (
            <>
              <div className="mt-3 font-display text-4xl font-bold tabular">{formatGBP(preview.levyPence)}</div>
              <div className="mt-1 text-sm text-muted">{getJurisdiction(property.jurisdictionId).name}</div>
              <ol className="mt-4 flex flex-col gap-1.5 border-t border-line pt-4 text-sm">
                {preview.working.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ol>
              {preview.warnings.length > 0 && (
                <ul className="mt-4 flex flex-col gap-2 text-[0.8125rem] text-amber">
                  {preview.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
