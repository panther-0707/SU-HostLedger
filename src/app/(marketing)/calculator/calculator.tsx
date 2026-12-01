"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Checkbox, Field, Input, Select } from "@/components/ui";
import { addDays, isISODate } from "@/lib/dates";
import { calculateLevy, LevyInputError } from "@/lib/levy/engine";
import { describeRate, getJurisdiction, JURISDICTIONS, LEVY_JURISDICTIONS, NATION_LABELS } from "@/lib/levy/jurisdictions";
import { suggestJurisdiction } from "@/lib/levy/postcodes";
import { ACCOMMODATION_TYPES, type AccommodationType, type BookingInput } from "@/lib/levy/types";
import { formatGBP, parseMoney } from "@/lib/money";

const NATIONS = ["scotland", "wales", "england", "northern_ireland"] as const;

export function Calculator({ today }: { today: string }) {
  const [area, setArea] = useState("edinburgh");
  const [postcode, setPostcode] = useState("");
  const [type, setType] = useState<AccommodationType>("self_catering");
  const [checkIn, setCheckIn] = useState("2027-08-09");
  const [nights, setNights] = useState(6);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [price, setPrice] = useState("600");
  const [cleaning, setCleaning] = useState("");
  const [bookingDate, setBookingDate] = useState(today);
  const [vat, setVat] = useState(false);

  const booking: BookingInput | null = useMemo(() => {
    if (!isISODate(checkIn) || !(nights > 0) || nights > 365) return null;
    return {
      checkIn,
      checkOut: addDays(checkIn, nights),
      bookingDate: isISODate(bookingDate) ? bookingDate : null,
      adults: Math.max(0, adults || 0),
      children: Math.max(0, children || 0),
      accommodationPence: Math.max(0, parseMoney(price) ?? 0),
      cleaningFeePence: Math.max(0, parseMoney(cleaning) ?? 0),
      status: "confirmed",
    };
  }, [checkIn, nights, adults, children, price, cleaning, bookingDate]);

  const ctx = (id: string) => ({ jurisdictionId: id, accommodationType: type, vatRegistered: vat, pricesIncludeVat: vat });

  const result = useMemo(() => {
    if (!booking) return null;
    try {
      return calculateLevy(booking, ctx(area));
    } catch (e) {
      if (e instanceof LevyInputError) return null;
      throw e;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking, area, type, vat]);

  const comparison = useMemo(() => {
    if (!booking) return [];
    return LEVY_JURISDICTIONS.map((j) => ({ j, r: calculateLevy(booking, ctx(j.id)) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking, type, vat]);

  const j = getJurisdiction(area);
  const suggested = suggestJurisdiction(postcode);

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_24rem]">
      <form className="flex flex-col gap-8" onSubmit={(e) => e.preventDefault()}>
        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 font-display text-lg font-semibold">Where</legend>
          <Field
            label="Postcode (optional)"
            htmlFor="c-postcode"
            hint={
              suggested && suggested !== area ? (
                <>
                  Usually {getJurisdiction(suggested).name}.{" "}
                  <button type="button" className="font-semibold text-thistle underline" onClick={() => setArea(suggested)}>
                    Use it
                  </button>
                </>
              ) : undefined
            }
          >
            <Input id="c-postcode" value={postcode} onChange={(e) => setPostcode(e.target.value)} className="uppercase" autoComplete="postal-code" />
          </Field>
          <Field label="Area" htmlFor="c-area">
            <Select id="c-area" value={area} onChange={(e) => setArea(e.target.value)}>
              {NATIONS.map((n) => (
                <optgroup key={n} label={NATION_LABELS[n]}>
                  {JURISDICTIONS.filter((x) => x.nation === n).map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </Field>
          <Field label="Type of accommodation" htmlFor="c-type" className="sm:col-span-2">
            <Select id="c-type" value={type} onChange={(e) => setType(e.target.value as AccommodationType)}>
              {ACCOMMODATION_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>
        </fieldset>

        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 font-display text-lg font-semibold">The stay</legend>
          <Field label="Check-in" htmlFor="c-in">
            <Input id="c-in" type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
          </Field>
          <Field label="Nights" htmlFor="c-nights">
            <Input id="c-nights" type="number" min={1} max={365} value={nights} onChange={(e) => setNights(Number(e.target.value))} />
          </Field>
          <Field label="Adults" htmlFor="c-adults">
            <Input id="c-adults" type="number" min={0} max={50} value={adults} onChange={(e) => setAdults(Number(e.target.value))} />
          </Field>
          <Field label="Children (under 18)" htmlFor="c-children">
            <Input id="c-children" type="number" min={0} max={50} value={children} onChange={(e) => setChildren(Number(e.target.value))} />
          </Field>
          <Field label="Date booked" htmlFor="c-booked" hint="Some levies don't apply to bookings made early." className="sm:col-span-2">
            <Input id="c-booked" type="date" value={bookingDate} onChange={(e) => setBookingDate(e.target.value)} />
          </Field>
        </fieldset>

        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 font-display text-lg font-semibold">Price</legend>
          <Field label="Price for the nights (£)" htmlFor="c-price" hint="Without cleaning, extras or the levy.">
            <Input id="c-price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <Field label="Cleaning fee (£)" htmlFor="c-cleaning" hint="If every guest pays it.">
            <Input id="c-cleaning" inputMode="decimal" value={cleaning} onChange={(e) => setCleaning(e.target.value)} placeholder="0" />
          </Field>
          <div className="sm:col-span-2">
            <Checkbox label="I'm VAT registered and my prices include VAT" checked={vat} onChange={(e) => setVat(e.target.checked)} />
          </div>
        </fieldset>
      </form>

      <aside className="lg:sticky lg:top-6 lg:self-start" aria-live="polite">
        <div className="rounded-lg border-2 border-ink bg-surface p-6 shadow-[6px_6px_0_0_var(--color-ink)]">
          <div className="text-sm text-muted">Levy in {j.name}</div>
          <div className="mt-1 font-display text-5xl font-bold tabular">{result ? formatGBP(result.levyPence) : "—"}</div>
          <div className="mt-1 text-sm text-muted">{describeRate(j)}</div>
          {result && (
            <ol className="mt-5 flex flex-col gap-1.5 border-t border-line pt-4 text-sm">
              {result.working.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ol>
          )}
          {result?.warnings.map((w) => (
            <p key={w} className="mt-3 text-[0.8125rem] text-amber">
              {w}
            </p>
          ))}
          {!result && <p className="mt-4 text-sm text-postbox">Enter a check-in date and at least one night.</p>}
          {j.registration && (
            <p className="mt-4 rounded-md bg-amber-tint p-3 text-[0.8125rem] text-amber">{j.registration.note}</p>
          )}
        </div>

        {comparison.length > 0 && (
          <div className="mt-8">
            <h2 className="mb-2 font-display text-lg font-semibold">The same stay elsewhere</h2>
            <table className="ledger text-sm">
              <tbody>
                {comparison.map(({ j: x, r }) => (
                  <tr key={x.id}>
                    <td>
                      <button type="button" className="text-left font-semibold underline-offset-2 hover:underline" onClick={() => setArea(x.id)}>
                        {x.name}
                      </button>
                    </td>
                    <td className="num">{r.liable ? formatGBP(r.levyPence) : <span className="text-muted">Not liable</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-6 text-sm text-ink-soft">
          Got more than one booking?{" "}
          <Link href="/signup" className="font-semibold text-thistle underline">
            HostLedger does every booking and the quarterly return
          </Link>
          .
        </p>
      </aside>
    </div>
  );
}
