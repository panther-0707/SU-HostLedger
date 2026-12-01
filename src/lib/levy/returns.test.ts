import { describe, expect, it } from "vitest";
import { getJurisdiction } from "./jurisdictions";
import { periodByKey, periodFor, periodsBetween } from "./periods";
import { buildReturn, type ReturnBooking } from "./returns";
import type { PropertyContext } from "./types";

const edinburgh = getJurisdiction("edinburgh");
const ctx: PropertyContext = {
  jurisdictionId: "edinburgh",
  accommodationType: "self_catering",
  vatRegistered: false,
  pricesIncludeVat: false,
};

let n = 0;
function b(o: Partial<ReturnBooking>): ReturnBooking {
  n += 1;
  return {
    id: `b${n}`,
    channel: "airbnb",
    reference: `REF${n}`,
    guestName: null,
    checkIn: "2026-08-01",
    checkOut: "2026-08-03",
    bookingDate: "2026-02-01",
    adults: 2,
    children: 0,
    accommodationPence: 20000,
    status: "confirmed",
    ...o,
  };
}

describe("return periods", () => {
  it("matches Edinburgh's published timetable", () => {
    const first = periodFor(edinburgh, "2026-08-15");
    expect(first).toMatchObject({
      key: "2026-Q3",
      start: "2026-07-24",
      end: "2026-09-30",
      submissionDue: "2026-10-30",
      paymentDue: "2026-11-13",
    });
    expect(periodFor(edinburgh, "2026-11-01")).toMatchObject({ submissionDue: "2027-01-30", paymentDue: "2027-02-13" });
    expect(periodFor(edinburgh, "2027-02-01")).toMatchObject({ submissionDue: "2027-04-30", paymentDue: "2027-05-14" });
    expect(periodFor(edinburgh, "2027-05-01")).toMatchObject({ submissionDue: "2027-07-30", paymentDue: "2027-08-13" });
  });

  it("lists every period from the start up to today", () => {
    const ps = periodsBetween(edinburgh, "2027-01-05");
    expect(ps.map((p) => p.key)).toEqual(["2026-Q3", "2026-Q4", "2027-Q1"]);
  });

  it("looks periods up by key and refuses ones before the scheme", () => {
    expect(periodByKey(edinburgh, "2026-Q4")?.start).toBe("2026-10-01");
    expect(periodByKey(edinburgh, "2026-Q2")).toBeNull();
    expect(periodByKey(edinburgh, "nonsense")).toBeNull();
  });

  it("has no deadlines for Wales until the WRA publishes them", () => {
    const p = periodFor(getJurisdiction("cardiff"), "2027-05-01");
    expect(p.submissionDue).toBeNull();
    expect(p.deadlinesConfirmed).toBe(false);
  });
});

describe("buildReturn", () => {
  const period = periodFor(edinburgh, "2026-08-01");

  it("totals the levy, retention and payable amount", () => {
    const r = buildReturn(ctx, period, [
      b({ accommodationPence: 20000 }), // £10.00
      b({ checkIn: "2026-09-10", checkOut: "2026-09-17", accommodationPence: 70000 }), // 5 of 7 nights -> £25.00
      b({ status: "cancelled" }),
      b({ bookingDate: "2025-08-01", accommodationPence: 15000 }), // pre-trigger booking
      b({ checkIn: "2026-10-02", checkOut: "2026-10-04" }), // next quarter: ignored
    ]);
    expect(r.lines).toHaveLength(4);
    expect(r.liableBookings).toBe(2);
    expect(r.levyDuePence).toBe(3500);
    expect(r.retainedPence).toBe(70);
    expect(r.payablePence).toBe(3430);
    expect(r.excludedBookings).toEqual({ cancelled: 1, booked_before_trigger_date: 1 });
  });

  it("produces the monthly figures Edinburgh asks for", () => {
    const r = buildReturn(ctx, period, [
      b({ accommodationPence: 20000, cleaningFeePence: 3000 }),
      b({ checkIn: "2026-09-10", checkOut: "2026-09-17", accommodationPence: 70000 }),
      b({ checkIn: "2026-09-20", checkOut: "2026-09-22", bookingDate: "2025-08-01", accommodationPence: 15000 }),
    ]);
    expect(r.months.map((m) => m.month)).toEqual(["2026-07", "2026-08", "2026-09"]);
    const aug = r.months[1];
    expect(aug.accommodationRevenuePence).toBe(23000);
    const sep = r.months[2];
    expect(sep.accommodationRevenuePence).toBe(85000);
    expect(sep.bookedBeforeTriggerRevenuePence).toBe(15000);
    expect(sep.beyondCapRevenuePence).toBe(20000);
  });

  it("puts a stay straddling the scheme start into the first return", () => {
    const r = buildReturn(ctx, period, [b({ checkIn: "2026-07-20", checkOut: "2026-07-26", accommodationPence: 60000 })]);
    expect(r.lines).toHaveLength(1);
    // Nights 20-24 are the first five; only the 24th is on or after the start.
    expect(r.lines[0].result.leviableNights).toBe(1);
    expect(r.levyDuePence).toBe(500);
  });

  it("leaves out stays that ended before the levy started", () => {
    const r = buildReturn(ctx, period, [
      b({ checkIn: "2025-08-01", checkOut: "2025-08-04" }),
      b({ checkIn: "2026-07-20", checkOut: "2026-07-24" }), // checks out on the start date
      b({ checkIn: "2026-08-01", checkOut: "2026-08-03" }),
    ]);
    expect(r.lines).toHaveLength(1);
    expect(r.months.find((m) => m.month === "2026-07")?.bookings).toBe(0);
  });

  it("warns when the council hasn't published a retention rate", () => {
    const aberdeen = getJurisdiction("aberdeen");
    const r = buildReturn({ ...ctx, jurisdictionId: "aberdeen" }, periodFor(aberdeen, "2027-04-10"), [
      b({ checkIn: "2027-04-10", checkOut: "2027-04-12", bookingDate: "2026-12-01", accommodationPence: 10000 }),
    ]);
    expect(r.levyDuePence).toBe(700);
    expect(r.payablePence).toBe(700);
    expect(r.warnings.join(" ")).toMatch(/hasn't published/);
  });
});
