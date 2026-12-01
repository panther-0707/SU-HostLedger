"use client";

import { useState, useTransition } from "react";
import { Button, Field, FormMessage, Textarea } from "@/components/ui";
import type { EmailParseResult, ParsedEmailBooking } from "@/lib/parse-email/rules";
import { BookingForm, type BookingFormProperty } from "../bookings/booking-form";
import { emptyBooking, toMoneyInput, type BookingFormValues } from "../bookings/booking-values";
import { readBookingEmail } from "./actions";

const FIELD_LABELS: Partial<Record<keyof ParsedEmailBooking, string>> = {
  checkIn: "check-in date",
  checkOut: "check-out date",
  adults: "number of guests",
  accommodationPence: "accommodation price",
};

const SAMPLE = `New booking confirmed! Ana arrives Dec 18.
Check-in
Fri, Dec 18
Checkout
Tue, Dec 22
Guests
2 adults, 1 child
Confirmation code
HMABC12345
£120.00 x 4 nights £480.00
Cleaning fee £45.00
Guest service fee £70.00
Total (GBP) £595.00
Airbnb`;

function toValues(b: ParsedEmailBooking, propertyId: string): BookingFormValues {
  return {
    ...emptyBooking(propertyId),
    channel: b.channel ?? "direct",
    reference: b.reference ?? "",
    guestName: b.guestName ?? "",
    bookingDate: b.bookingDate ?? "",
    checkIn: b.checkIn ?? "",
    checkOut: b.checkOut ?? "",
    adults: b.adults ?? 1,
    children: b.children ?? 0,
    accommodation: toMoneyInput(b.accommodationPence),
    cleaningFee: toMoneyInput(b.cleaningFeePence),
    source: "email",
  };
}

export function EmailFlow({ properties, aiOn }: { properties: BookingFormProperty[]; aiOn: boolean }) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<EmailParseResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [attempt, setAttempt] = useState(0);

  function read() {
    setError(null);
    start(async () => {
      const res = await readBookingEmail(text);
      if ("error" in res) {
        setError(res.error);
        setResult(null);
      } else {
        setResult(res);
        setAttempt((n) => n + 1);
      }
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        {error && <FormMessage tone="error">{error}</FormMessage>}
        <Field
          label="Booking confirmation email"
          htmlFor="email-text"
          hint={
            aiOn
              ? "Read with AI, with the built-in rules as a fallback. Nothing is saved until you add the booking."
              : "Read with HostLedger's built-in rules, which know Airbnb and Booking.com emails. Nothing is saved until you add the booking."
          }
        >
          <Textarea id="email-text" rows={10} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the email text here" />
        </Field>
        <div className="flex flex-wrap gap-3">
          <Button onClick={read} disabled={pending || !text.trim()}>
            {pending ? "Reading…" : "Read email"}
          </Button>
          <Button variant="ghost" onClick={() => setText(SAMPLE)} type="button">
            Try a sample email
          </Button>
        </div>
      </div>

      {result && (
        <section className="flex flex-col gap-5 border-t border-line pt-8" aria-label="Booking from email">
          <div>
            <h2 className="text-xl font-semibold">Check the details and add the booking</h2>
            {result.missing.length > 0 ? (
              <p className="mt-1 text-sm text-amber">
                Couldn&apos;t find the {result.missing.map((m) => FIELD_LABELS[m] ?? m).join(", ")}. Fill those in below.
              </p>
            ) : (
              <p className="mt-1 text-sm text-muted">Found everything needed to work out the levy.</p>
            )}
            {result.notes.length > 0 && (
              <ul className="mt-2 list-disc pl-5 text-sm text-muted">
                {result.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            )}
          </div>
          <BookingForm
            key={attempt}
            properties={properties}
            initial={toValues(result.booking, properties.length === 1 ? properties[0].id : "")}
          />
        </section>
      )}
    </div>
  );
}
