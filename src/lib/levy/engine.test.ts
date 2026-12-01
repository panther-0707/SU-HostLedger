import { describe, expect, it } from "vitest";
import { calculateLevy, LevyInputError, returnDateFor, splitEvenly } from "./engine";
import { getJurisdiction } from "./jurisdictions";
import type { BookingInput, PropertyContext } from "./types";

const edinburgh: PropertyContext = {
  jurisdictionId: "edinburgh",
  accommodationType: "self_catering",
  vatRegistered: false,
  pricesIncludeVat: false,
};

function booking(overrides: Partial<BookingInput> = {}): BookingInput {
  return {
    checkIn: "2026-08-10",
    checkOut: "2026-08-13",
    bookingDate: "2026-01-15",
    adults: 2,
    children: 0,
    accommodationPence: 30000,
    status: "confirmed",
    ...overrides,
  };
}

describe("splitEvenly", () => {
  it("adds up exactly to the total", () => {
    const parts = splitEvenly(1000, 3);
    expect(parts).toEqual([334, 333, 333]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(1000);
  });
});

describe("Edinburgh (5%, first 5 nights, 2% retention)", () => {
  it("charges 5% on a short stay", () => {
    const r = calculateLevy(booking(), edinburgh);
    expect(r.liable).toBe(true);
    expect(r.leviableNights).toBe(3);
    expect(r.levyPence).toBe(1500); // £300 × 5%
  });

  it("caps a 7-night stay at the first 5 nights", () => {
    const r = calculateLevy(
      booking({ checkIn: "2026-08-01", checkOut: "2026-08-08", accommodationPence: 70000 }),
      edinburgh,
    );
    expect(r.leviableNights).toBe(5);
    expect(r.basePence).toBe(50000);
    expect(r.levyPence).toBe(2500);
    expect(r.beyondCapPence).toBe(20000);
    expect(r.warnings.some((w) => w.includes("estimated"))).toBe(true);
  });

  it("uses the real value of the first 5 nights when nightly prices are given", () => {
    const r = calculateLevy(
      booking({
        checkIn: "2026-08-01",
        checkOut: "2026-08-08",
        accommodationPence: 100000,
        nightlyPence: [20000, 20000, 20000, 10000, 10000, 10000, 10000],
      }),
      edinburgh,
    );
    expect(r.basePence).toBe(80000);
    expect(r.levyPence).toBe(4000);
    expect(r.warnings.some((w) => w.includes("estimated"))).toBe(false);
  });

  it("includes a mandatory flat cleaning fee but excludes optional cleaning and extras", () => {
    const withCleaning = calculateLevy(booking({ cleaningFeePence: 4000, extrasPence: 2500 }), edinburgh);
    expect(withCleaning.basePence).toBe(34000);
    expect(withCleaning.levyPence).toBe(1700);

    const optional = calculateLevy(booking({ cleaningFeePence: 4000, cleaningOptional: true }), edinburgh);
    expect(optional.levyPence).toBe(1500);
  });

  it("removes VAT first when prices include VAT", () => {
    const r = calculateLevy(booking({ accommodationPence: 36000 }), {
      ...edinburgh,
      vatRegistered: true,
      pricesIncludeVat: true,
    });
    expect(r.basePence).toBe(30000);
    expect(r.levyPence).toBe(1500);
  });

  it("ignores VAT for providers who aren't VAT registered", () => {
    const r = calculateLevy(booking({ accommodationPence: 36000 }), { ...edinburgh, pricesIncludeVat: true });
    expect(r.levyPence).toBe(1800);
  });

  it("exempts bookings made before 1 October 2025", () => {
    const r = calculateLevy(booking({ bookingDate: "2025-09-30" }), edinburgh);
    expect(r.liable).toBe(false);
    expect(r.notLiableReason).toBe("booked_before_trigger_date");
  });

  it("treats an unknown booking date as liable and warns", () => {
    const r = calculateLevy(booking({ bookingDate: null }), edinburgh);
    expect(r.liable).toBe(true);
    expect(r.warnings[0]).toMatch(/Booking date unknown/);
  });

  it("only charges nights from 24 July 2026 for a stay that straddles the start", () => {
    const r = calculateLevy(
      booking({ checkIn: "2026-07-22", checkOut: "2026-07-26", accommodationPence: 40000 }),
      edinburgh,
    );
    expect(r.leviableNights).toBe(2); // 24th and 25th
    expect(r.levyPence).toBe(1000);
    expect(returnDateFor({ checkIn: "2026-07-22", checkOut: "2026-07-26" }, getJurisdiction("edinburgh"))).toBe("2026-07-24");
    // A stay that ended before the start keeps its own date.
    expect(returnDateFor({ checkIn: "2026-07-01", checkOut: "2026-07-05" }, getJurisdiction("edinburgh"))).toBe("2026-07-01");
  });

  it("isn't liable when every night is before the start", () => {
    const r = calculateLevy(booking({ checkIn: "2026-07-01", checkOut: "2026-07-05" }), edinburgh);
    expect(r.notLiableReason).toBe("before_scheme_start");
  });

  it("leaves out cancellations and no-shows", () => {
    expect(calculateLevy(booking({ status: "cancelled" }), edinburgh).notLiableReason).toBe("cancelled");
    expect(calculateLevy(booking({ status: "no_show" }), edinburgh).notLiableReason).toBe("no_show");
  });

  it("rejects impossible dates", () => {
    expect(() => calculateLevy(booking({ checkOut: "2026-08-10" }), edinburgh)).toThrow(LevyInputError);
  });
});

describe("Glasgow (5%, no cap)", () => {
  const glasgow: PropertyContext = { ...edinburgh, jurisdictionId: "glasgow" };
  it("charges every night of a long stay", () => {
    const r = calculateLevy(
      booking({ checkIn: "2027-02-01", checkOut: "2027-02-11", bookingDate: "2026-11-01", accommodationPence: 100000 }),
      glasgow,
    );
    expect(r.leviableNights).toBe(10);
    expect(r.levyPence).toBe(5000);
  });
  it("is not liable before 25 January 2027", () => {
    const r = calculateLevy(booking({ checkIn: "2027-01-10", checkOut: "2027-01-12", bookingDate: "2026-06-01" }), glasgow);
    expect(r.notLiableReason).toBe("before_scheme_start");
  });
});

describe("Aberdeen (7%)", () => {
  it("charges 7%", () => {
    const r = calculateLevy(
      booking({ checkIn: "2027-04-03", checkOut: "2027-04-05", bookingDate: "2026-12-01", accommodationPence: 14000 }),
      { ...edinburgh, jurisdictionId: "aberdeen" },
    );
    expect(r.levyPence).toBe(980);
  });
});

describe("Cardiff (per person per night)", () => {
  const cardiff: PropertyContext = { ...edinburgh, jurisdictionId: "cardiff" };
  const stay = (o: Partial<BookingInput> = {}) =>
    booking({ checkIn: "2027-05-01", checkOut: "2027-05-08", bookingDate: "2026-10-10", ...o });

  it("matches the WRA worked example: 4 visitors × 7 nights = £36.40", () => {
    const r = calculateLevy(stay({ adults: 2, children: 2 }), cardiff);
    expect(r.personNights).toBe(28);
    expect(r.levyPence).toBe(3640);
  });

  it("matches a couple in a hotel for two nights = £5.20", () => {
    const r = calculateLevy(stay({ checkOut: "2027-05-03", adults: 2 }), { ...cardiff, accommodationType: "hotel" });
    expect(r.levyPence).toBe(520);
  });

  it("uses 75p and ignores under-18s for tent pitches", () => {
    const r = calculateLevy(stay({ checkOut: "2027-05-03", adults: 2, children: 3 }), {
      ...cardiff,
      accommodationType: "campsite_pitch",
    });
    expect(r.personNights).toBe(4);
    expect(r.levyPence).toBe(300);
  });

  it("exempts bookings longer than 31 nights", () => {
    const r = calculateLevy(stay({ checkOut: "2027-06-02" }), cardiff);
    expect(r.notLiableReason).toBe("long_stay_exempt");
  });

  it("exempts bookings made before 28 September 2026", () => {
    const r = calculateLevy(stay({ bookingDate: "2026-09-27" }), cardiff);
    expect(r.notLiableReason).toBe("booked_before_trigger_date");
  });
});

describe("areas with no levy", () => {
  it("returns nothing owed in England", () => {
    const r = calculateLevy(booking(), { ...edinburgh, jurisdictionId: "england" });
    expect(r.liable).toBe(false);
    expect(r.notLiableReason).toBe("no_levy_in_area");
  });
});
