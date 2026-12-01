import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase, setDb } from "@/lib/db";
import {
  createBooking,
  createProperty,
  createSession,
  createUser,
  deleteSession,
  findUserBySessionToken,
  getBooking,
  getProperty,
  importBookings,
  listBookings,
  listProperties,
  recordFiling,
  type BookingInput,
  type PropertyInput,
} from "./repo";
import { complianceCalendar, mtdOverview, returnDetail, returnsOverview } from "@/lib/services";

const propertyInput: PropertyInput = {
  name: "Leith Flat",
  address: "1 Shore",
  postcode: "EH6 6QW",
  jurisdictionId: "edinburgh",
  accommodationType: "self_catering",
  vatRegistered: false,
  pricesIncludeVat: false,
  licenceNumber: "EH-1",
  licenceExpiry: null,
  registrationNumber: null,
};

function bookingInput(propertyId: string, o: Partial<BookingInput> = {}): BookingInput {
  return {
    propertyId,
    channel: "airbnb",
    reference: null,
    guestName: "Guest",
    bookingDate: "2026-03-01",
    checkIn: "2026-08-10",
    checkOut: "2026-08-12",
    adults: 2,
    children: 0,
    accommodationPence: 20000,
    cleaningFeePence: 0,
    cleaningOptional: false,
    extrasPence: 0,
    nightlyPence: null,
    status: "confirmed",
    source: "manual",
    notes: "",
    ...o,
  };
}

beforeEach(() => {
  setDb(openDatabase(":memory:"));
});

describe("accounts and sessions", () => {
  it("finds a user by session token and forgets it after sign-out", () => {
    const u = createUser({ email: "Host@Example.com", name: "Host", passwordHash: "x" });
    expect(u.email).toBe("host@example.com");
    const { token } = createSession(u.id);
    expect(findUserBySessionToken(token)?.id).toBe(u.id);
    deleteSession(token);
    expect(findUserBySessionToken(token)).toBeNull();
    expect(findUserBySessionToken("made-up")).toBeNull();
  });

  it("rejects a duplicate email", () => {
    createUser({ email: "a@b.com", name: "A", passwordHash: "x" });
    expect(() => createUser({ email: "A@B.com", name: "A2", passwordHash: "y" })).toThrow();
  });
});

describe("data isolation", () => {
  it("never shows one host's data to another", () => {
    const alice = createUser({ email: "alice@x.com", name: "Alice", passwordHash: "x" });
    const bob = createUser({ email: "bob@x.com", name: "Bob", passwordHash: "x" });
    const p = createProperty(alice.id, propertyInput);
    const b = createBooking(alice.id, bookingInput(p.id));

    expect(listProperties(bob.id)).toEqual([]);
    expect(getProperty(bob.id, p.id)).toBeNull();
    expect(getBooking(bob.id, b.id)).toBeNull();
    expect(listBookings(bob.id)).toEqual([]);
    expect(() => createBooking(bob.id, bookingInput(p.id))).toThrow("Property not found");
    expect(() =>
      recordFiling(bob.id, { propertyId: p.id, jurisdictionId: "edinburgh", periodKey: "2026-Q3", levyDuePence: 0, payablePence: 0 }, "filed"),
    ).toThrow();
  });
});

describe("importBookings", () => {
  it("updates bookings it has seen before instead of duplicating them", () => {
    const u = createUser({ email: "h@x.com", name: "H", passwordHash: "x" });
    const p = createProperty(u.id, propertyInput);
    const first = importBookings(u.id, [bookingInput(p.id, { reference: "HM1", source: "csv" })]);
    expect(first).toEqual({ created: 1, updated: 0 });
    const second = importBookings(u.id, [
      bookingInput(p.id, { reference: "HM1", accommodationPence: 25000, source: "csv" }),
      bookingInput(p.id, { reference: "HM2", source: "csv" }),
    ]);
    expect(second).toEqual({ created: 1, updated: 1 });
    expect(listBookings(u.id)).toHaveLength(2);
    expect(listBookings(u.id).find((b) => b.reference === "HM1")?.accommodationPence).toBe(25000);
  });
});

describe("services", () => {
  it("builds returns, tracks filing and feeds the calendar", () => {
    const u = createUser({ email: "h@x.com", name: "H", passwordHash: "x" });
    const p = createProperty(u.id, propertyInput);
    createBooking(u.id, bookingInput(p.id)); // £200 -> £10 levy
    createBooking(u.id, bookingInput(p.id, { checkIn: "2026-11-02", checkOut: "2026-11-04", accommodationPence: 30000 }));

    const groups = returnsOverview(u.id, "2026-11-30");
    expect(groups.map((g) => g.period.key)).toEqual(["2026-Q4", "2026-Q3"]);
    const q3 = groups[1];
    expect(q3.levyDuePence).toBe(1000);
    expect(q3.payablePence).toBe(980);
    expect(q3.isOpen).toBe(false);

    let alerts = complianceCalendar(u.id, "2026-11-30");
    expect(alerts.find((a) => a.id === "return-edinburgh|2026-Q3")?.severity).toBe("overdue");

    recordFiling(u.id, { propertyId: p.id, jurisdictionId: "edinburgh", periodKey: "2026-Q3", levyDuePence: 1000, payablePence: 980 }, "paid");
    alerts = complianceCalendar(u.id, "2026-11-30");
    expect(alerts.find((a) => a.id === "return-edinburgh|2026-Q3")?.severity).toBe("done");
    expect(alerts.find((a) => a.id === "payment-edinburgh|2026-Q3")?.severity).toBe("done");

    const detail = returnDetail(u.id, "edinburgh", "2026-Q3", "2026-11-30");
    expect(detail?.allPaid).toBe(true);
    expect(returnDetail(u.id, "glasgow", "2027-Q1", "2026-11-30")).toBeNull();
    expect(returnDetail(u.id, "edinburgh", "1999-Q1", "2026-11-30")).toBeNull();
  });

  it("works out MTD income from bookings", () => {
    const u = createUser({ email: "h@x.com", name: "H", passwordHash: "x" });
    const p = createProperty(u.id, propertyInput);
    createBooking(u.id, bookingInput(p.id, { checkIn: "2026-05-01", checkOut: "2026-05-03", accommodationPence: 3_100_000 }));
    createBooking(u.id, bookingInput(p.id, { checkIn: "2026-06-01", checkOut: "2026-06-03", status: "cancelled" }));
    const o = mtdOverview(u.id, 2026);
    expect(o.quarters[0].incomePence).toBe(3_100_000);
    // £31,000 in 2026/27 > £20,000 threshold -> MTD from April 2028
    expect(o.status.mandatedFrom).toBe("2028-04-06");
  });
});
