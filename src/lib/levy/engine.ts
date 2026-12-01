import { nightsOf, formatDate, type ISODate } from "@/lib/dates";
import { formatGBP, type Pence } from "@/lib/money";
import { getJurisdiction } from "./jurisdictions";
import type {
  BookingInput,
  Jurisdiction,
  LevyResult,
  NotLiableReason,
  PercentageRule,
  PerPersonNightRule,
  PropertyContext,
} from "./types";

export const VAT_RATE = 0.2;

export const NOT_LIABLE_LABELS: Record<NotLiableReason, string> = {
  no_levy_in_area: "No levy in this area",
  cancelled: "Cancelled, so the guest never took entry",
  no_show: "No-show, so the guest never took entry",
  before_scheme_start: "Every leviable night is before the levy started",
  booked_before_trigger_date: "Booked before the levy applied to new bookings",
  long_stay_exempt: "Booking is longer than the long-stay limit",
};

function notLiable(
  jurisdictionId: string,
  reason: NotLiableReason,
  working: string[] = [],
  warnings: string[] = [],
  beyondCapPence: Pence = 0,
): LevyResult {
  return {
    jurisdictionId,
    liable: false,
    notLiableReason: reason,
    levyPence: 0,
    leviableNights: 0,
    personNights: 0,
    basePence: 0,
    beyondCapPence,
    working: [...working, NOT_LIABLE_LABELS[reason]],
    warnings,
  };
}

/**
 * Split a total across n nights so the parts add up exactly to the total.
 * The remainder pence go to the earliest nights.
 */
export function splitEvenly(total: Pence, n: number): Pence[] {
  if (n <= 0) return [];
  const base = Math.floor(total / n);
  let remainder = total - base * n;
  return Array.from({ length: n }, () => {
    if (remainder > 0) {
      remainder--;
      return base + 1;
    }
    return base;
  });
}

function nightlyValues(b: BookingInput, n: number): { values: Pence[]; estimated: boolean } {
  if (b.nightlyPence && b.nightlyPence.length === n) {
    return { values: b.nightlyPence, estimated: false };
  }
  return { values: splitEvenly(b.accommodationPence, n), estimated: true };
}

function validate(b: BookingInput): string | null {
  if (!(b.checkOut > b.checkIn)) return "Check-out must be after check-in.";
  if (b.accommodationPence < 0) return "Accommodation amount can't be negative.";
  if (b.adults < 0 || b.children < 0) return "Guest numbers can't be negative.";
  return null;
}

function calculatePercentage(
  j: Jurisdiction,
  rule: PercentageRule,
  b: BookingInput,
  p: PropertyContext,
): LevyResult {
  const working: string[] = [];
  const warnings: string[] = [];
  const nights = nightsOf(b.checkIn, b.checkOut);
  const { values, estimated } = nightlyValues(b, nights.length);

  const cap = rule.maxConsecutiveNights ?? nights.length;
  const beyondCapPence = values.slice(cap).reduce((s, v) => s + v, 0);

  if (b.status === "cancelled") return notLiable(j.id, "cancelled");
  if (b.status === "no_show") return notLiable(j.id, "no_show");

  if (j.bookingsMadeFrom) {
    if (!b.bookingDate) {
      warnings.push(
        `Booking date unknown, so it's treated as liable. Bookings made before ${formatDate(j.bookingsMadeFrom, "long")} are exempt.`,
      );
    } else if (b.bookingDate < j.bookingsMadeFrom) {
      return notLiable(
        j.id,
        "booked_before_trigger_date",
        [`Booked on ${formatDate(b.bookingDate, "long")}, before ${formatDate(j.bookingsMadeFrom, "long")}`],
        [],
        beyondCapPence,
      );
    }
  }

  const liveFrom = j.liveFrom ?? "0000-01-01";
  const leviableIdx: number[] = [];
  for (let i = 0; i < Math.min(cap, nights.length); i++) {
    if (nights[i] >= liveFrom) leviableIdx.push(i);
  }
  if (leviableIdx.length === 0) {
    return notLiable(j.id, "before_scheme_start", [`Levy starts ${formatDate(liveFrom, "long")}`], [], beyondCapPence);
  }

  const nightsValue = leviableIdx.reduce((s, i) => s + values[i], 0);
  working.push(
    `${leviableIdx.length} leviable night${leviableIdx.length === 1 ? "" : "s"} of ${nights.length}` +
      (rule.maxConsecutiveNights && nights.length > rule.maxConsecutiveNights
        ? ` (capped at the first ${rule.maxConsecutiveNights})`
        : "") +
      `: ${formatGBP(nightsValue)}`,
  );
  if (leviableIdx.length < nights.length && estimated) {
    warnings.push(
      "Nightly prices weren't provided, so the value of the leviable nights was estimated by splitting the total evenly. Councils use the actual value of those nights; add nightly prices for an exact figure.",
    );
  }
  if (leviableIdx[0] > 0 || (nights[0] < liveFrom && leviableIdx.length > 0)) {
    working.push(`Nights before ${formatDate(liveFrom, "long")} aren't leviable`);
  }

  let base = nightsValue;
  const cleaning = b.cleaningFeePence ?? 0;
  if (cleaning > 0) {
    if (b.cleaningOptional) {
      working.push(`Optional cleaning ${formatGBP(cleaning)} excluded`);
    } else {
      base += cleaning;
      working.push(`+ mandatory cleaning fee ${formatGBP(cleaning)}`);
    }
  }
  if ((b.extrasPence ?? 0) > 0) {
    working.push(`Extras ${formatGBP(b.extrasPence ?? 0)} excluded`);
  }

  if (p.vatRegistered && p.pricesIncludeVat) {
    const net = Math.round(base / (1 + VAT_RATE));
    working.push(`Remove VAT: ${formatGBP(base)} ÷ 1.2 = ${formatGBP(net)}`);
    base = net;
  }

  const levy = Math.round(base * rule.rate);
  working.push(`${formatGBP(base)} × ${+(rule.rate * 100).toFixed(2)}% = ${formatGBP(levy)}`);

  return {
    jurisdictionId: j.id,
    liable: true,
    levyPence: levy,
    leviableNights: leviableIdx.length,
    personNights: 0,
    basePence: base,
    beyondCapPence,
    working,
    warnings,
  };
}

function calculatePerPerson(
  j: Jurisdiction,
  rule: PerPersonNightRule,
  b: BookingInput,
  p: PropertyContext,
): LevyResult {
  const working: string[] = [];
  const warnings: string[] = [];
  const nights = nightsOf(b.checkIn, b.checkOut);

  if (b.status === "cancelled") return notLiable(j.id, "cancelled");
  if (b.status === "no_show") return notLiable(j.id, "no_show");

  if (j.bookingsMadeFrom) {
    if (!b.bookingDate) {
      warnings.push(
        `Booking date unknown, so it's treated as liable. Bookings made before ${formatDate(j.bookingsMadeFrom, "long")} are exempt.`,
      );
    } else if (b.bookingDate < j.bookingsMadeFrom) {
      return notLiable(j.id, "booked_before_trigger_date", [
        `Booked on ${formatDate(b.bookingDate, "long")}, before ${formatDate(j.bookingsMadeFrom, "long")}`,
      ]);
    }
  }

  if (nights.length > rule.maxBookingNights) {
    return notLiable(j.id, "long_stay_exempt", [
      `${nights.length} nights is more than ${rule.maxBookingNights}`,
    ]);
  }

  const liveFrom = j.liveFrom ?? "0000-01-01";
  const leviable = nights.filter((n) => n >= liveFrom).length;
  if (leviable === 0) {
    return notLiable(j.id, "before_scheme_start", [`Levy starts ${formatDate(liveFrom, "long")}`]);
  }

  const lower = rule.lowerRateTypes.includes(p.accommodationType);
  const rate = lower ? rule.lowerRatePence : rule.higherRatePence;
  const persons = lower && rule.under18ExemptAtLowerRate ? b.adults : b.adults + b.children;
  if (lower && rule.under18ExemptAtLowerRate && b.children > 0) {
    working.push(`${b.children} under-18${b.children === 1 ? "" : "s"} not counted at the lower rate`);
  }
  if (persons === 0) {
    warnings.push("No guests recorded on this booking. Add the number of guests so the levy can be worked out.");
  }
  const personNights = persons * leviable;
  const levy = personNights * rate;
  working.push(
    `${persons} guest${persons === 1 ? "" : "s"} × ${leviable} night${leviable === 1 ? "" : "s"} = ${personNights} person-nights`,
  );
  working.push(`${personNights} × ${formatGBP(rate)} = ${formatGBP(levy)}`);

  return {
    jurisdictionId: j.id,
    liable: true,
    levyPence: levy,
    leviableNights: leviable,
    personNights,
    basePence: 0,
    beyondCapPence: 0,
    working,
    warnings,
  };
}

export class LevyInputError extends Error {}

/** Work out the levy owed on one booking. Pure function: no I/O. */
export function calculateLevy(booking: BookingInput, property: PropertyContext): LevyResult {
  const j = getJurisdiction(property.jurisdictionId);
  const problem = validate(booking);
  if (problem) throw new LevyInputError(problem);

  switch (j.rule.kind) {
    case "percentage":
      return calculatePercentage(j, j.rule, booking, property);
    case "per_person_night":
      return calculatePerPerson(j, j.rule, booking, property);
    default:
      return notLiable(j.id, "no_levy_in_area");
  }
}

/**
 * The date that decides which return a booking belongs to.
 * The levy is due when the guest takes entry, so it's the check-in date,
 * moved forward to the scheme start for stays that straddle it.
 */
export function returnDateFor(booking: Pick<BookingInput, "checkIn" | "checkOut">, j: Jurisdiction): ISODate {
  // Only stays that run past the start date move into the first return;
  // stays that ended before the levy began keep their own date (and fall outside every return).
  if (j.liveFrom && booking.checkIn < j.liveFrom && booking.checkOut > j.liveFrom) return j.liveFrom;
  return booking.checkIn;
}
