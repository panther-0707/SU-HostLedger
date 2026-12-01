import { isWithin, monthKey, nightsOf, type ISODate } from "@/lib/dates";
import type { Pence } from "@/lib/money";
import { calculateLevy, returnDateFor } from "./engine";
import { getJurisdiction } from "./jurisdictions";
import type { ReturnPeriod } from "./periods";
import type { BookingInput, LevyResult, NotLiableReason, PropertyContext } from "./types";

export interface ReturnBooking extends BookingInput {
  id: string;
  channel: string;
  reference: string | null;
  guestName: string | null;
}

export interface ReturnLine {
  booking: ReturnBooking;
  result: LevyResult;
  returnDate: ISODate;
}

export interface MonthBreakdown {
  month: string; // "2026-08"
  /** Total paid by customers for accommodation only, excluding the levy. */
  accommodationRevenuePence: Pence;
  /** Revenue from stays booked before the scheme's booking trigger date. */
  bookedBeforeTriggerRevenuePence: Pence;
  /** Revenue from nights beyond the night cap. */
  beyondCapRevenuePence: Pence;
  levyPence: Pence;
  occupiedNights: number;
  /** Persons x leviable nights (per-person schemes). */
  personNights: number;
  bookings: number;
}

export interface LevyReturn {
  jurisdictionId: string;
  period: ReturnPeriod;
  lines: ReturnLine[];
  liableBookings: number;
  excludedBookings: Partial<Record<NotLiableReason, number>>;
  leviableNights: number;
  personNights: number;
  levyDuePence: Pence;
  /** null when the council hasn't published the retention rate. */
  retentionRate: number | null;
  retainedPence: Pence;
  payablePence: Pence;
  months: MonthBreakdown[];
  warnings: string[];
}

function accommodationCharge(b: BookingInput): Pence {
  const cleaning = b.cleaningOptional ? 0 : (b.cleaningFeePence ?? 0);
  return b.accommodationPence + cleaning;
}

/**
 * Build one levy return for a property and period.
 * Bookings are assigned by the date the guest takes entry.
 */
export function buildReturn(
  property: PropertyContext,
  period: ReturnPeriod,
  bookings: ReturnBooking[],
): LevyReturn {
  const j = getJurisdiction(property.jurisdictionId);
  const lines: ReturnLine[] = [];
  const excluded: Partial<Record<NotLiableReason, number>> = {};
  const months = new Map<string, MonthBreakdown>();
  const warnings = new Set<string>();

  const month = (key: string): MonthBreakdown => {
    let m = months.get(key);
    if (!m) {
      m = {
        month: key,
        accommodationRevenuePence: 0,
        bookedBeforeTriggerRevenuePence: 0,
        beyondCapRevenuePence: 0,
        levyPence: 0,
        occupiedNights: 0,
        personNights: 0,
        bookings: 0,
      };
      months.set(key, m);
    }
    return m;
  };

  // Make sure every month in the period appears, even with no bookings.
  for (let d = period.start; d <= period.end; ) {
    month(monthKey(d));
    const [y, mo] = d.split("-").map(Number);
    d = mo === 12 ? `${y + 1}-01-01` : `${y}-${String(mo + 1).padStart(2, "0")}-01`;
  }

  for (const b of bookings) {
    const date = returnDateFor(b, j);
    if (!isWithin(date, period.start, period.end)) continue;
    const result = calculateLevy(b, property);
    lines.push({ booking: b, result, returnDate: date });
    result.warnings.forEach((w) => warnings.add(w));

    if (!result.liable && result.notLiableReason) {
      excluded[result.notLiableReason] = (excluded[result.notLiableReason] ?? 0) + 1;
    }
    if (b.status !== "confirmed") continue;

    const m = month(monthKey(date));
    const charge = accommodationCharge(b);
    m.accommodationRevenuePence += charge;
    m.occupiedNights += nightsOf(b.checkIn, b.checkOut).length;
    m.bookings += 1;
    if (result.notLiableReason === "booked_before_trigger_date") {
      m.bookedBeforeTriggerRevenuePence += charge;
    }
    m.beyondCapRevenuePence += result.beyondCapPence;
    m.levyPence += result.levyPence;
    m.personNights += result.personNights;
  }

  lines.sort((a, b) => a.returnDate.localeCompare(b.returnDate));

  const levyDue = lines.reduce((s, l) => s + l.result.levyPence, 0);
  const retentionRate = j.rule.kind === "percentage" ? j.rule.providerRetention : null;
  const retained = retentionRate ? Math.round(levyDue * retentionRate) : 0;
  if (j.rule.kind === "percentage" && retentionRate === null) {
    warnings.add(`${j.name} hasn't published how much providers keep yet, so the full levy is shown as payable.`);
  }

  return {
    jurisdictionId: j.id,
    period,
    lines,
    liableBookings: lines.filter((l) => l.result.liable).length,
    excludedBookings: excluded,
    leviableNights: lines.reduce((s, l) => s + l.result.leviableNights, 0),
    personNights: lines.reduce((s, l) => s + l.result.personNights, 0),
    levyDuePence: levyDue,
    retentionRate,
    retainedPence: retained,
    payablePence: levyDue - retained,
    months: [...months.values()].sort((a, b) => a.month.localeCompare(b.month)),
    warnings: [...warnings],
  };
}
