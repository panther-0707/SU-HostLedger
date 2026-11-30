import { describe, expect, it } from "vitest";
import { findDate, parseBookingEmailWithRules } from "./rules";

const TODAY = "2026-11-30";

describe("findDate", () => {
  it("finds dates with and without years", () => {
    expect(findDate("Fri, 12 March 2027 from 3pm", TODAY)).toBe("2027-03-12");
    expect(findDate("Thu, Dec 18", TODAY)).toBe("2026-12-18");
    expect(findDate("Tue, Feb 2", TODAY)).toBe("2027-02-02");
    expect(findDate("18/12/2026", TODAY)).toBe("2026-12-18");
  });
});

describe("parseBookingEmailWithRules", () => {
  it("reads an Airbnb-style confirmation", () => {
    const email = `New booking confirmed! Ana arrives Dec 18.
Send a message to confirm check-in details or welcome Ana.
Check-in
Fri, Dec 18
3:00 PM
Checkout
Tue, Dec 22
11:00 AM
Guests
2 adults, 1 child
Confirmation code
HMABC12345
Guest paid
£120.00 x 4 nights £480.00
Cleaning fee £45.00
Guest service fee £70.00
Total (GBP) £595.00
Airbnb, Inc.`;
    const r = parseBookingEmailWithRules(email, TODAY);
    expect(r.booking).toMatchObject({
      channel: "airbnb",
      reference: "HMABC12345",
      guestName: "Ana",
      checkIn: "2026-12-18",
      checkOut: "2026-12-22",
      adults: 2,
      children: 1,
      accommodationPence: 48000,
      cleaningFeePence: 4500,
      totalPence: 59500,
    });
    expect(r.missing).toEqual([]);
  });

  it("reads a Booking.com-style confirmation", () => {
    const email = `Booking.com
You have a new booking!
Booking number: 4012345678
Guest name: Sam Lee
Check-in: Monday 1 February 2027
Check-out: Thursday 4 February 2027
2 adults
Total price: GBP 345.00
Booked on: 20 November 2026`;
    const r = parseBookingEmailWithRules(email, TODAY);
    expect(r.booking).toMatchObject({
      channel: "booking_com",
      reference: "4012345678",
      guestName: "Sam Lee",
      checkIn: "2027-02-01",
      checkOut: "2027-02-04",
      bookingDate: "2026-11-20",
      adults: 2,
      accommodationPence: 34500,
    });
    expect(r.notes.join(" ")).toMatch(/total minus fees/);
  });

  it("works out check-out from the number of nights", () => {
    const r = parseBookingEmailWithRules("Booking for Jo Bloggs. Check-in: 3 January 2027 for 3 nights, 2 guests. Total: £300", TODAY);
    expect(r.booking.checkOut).toBe("2027-01-06");
    expect(r.booking.adults).toBe(2);
  });

  it("lists what it couldn't find", () => {
    const r = parseBookingEmailWithRules("Hello, thanks for your message!", TODAY);
    expect(r.missing).toEqual(["checkIn", "checkOut", "adults", "accommodationPence"]);
  });
});
