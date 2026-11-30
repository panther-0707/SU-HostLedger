import { describe, expect, it } from "vitest";
import { detectFormat, parseBookingsCsv, templateCsv } from "./csv";

describe("detectFormat", () => {
  it("recognises each export", () => {
    expect(detectFormat(["Confirmation code", "Status", "Start date", "End date", "Earnings"])).toBe("airbnb_reservations");
    expect(detectFormat(["Date", "Type", "Confirmation code", "Start date", "Nights", "Gross earnings"])).toBe(
      "airbnb_transactions",
    );
    expect(detectFormat(["Book number", "Check-in", "Check-out", "Price"])).toBe("booking_com");
    expect(detectFormat(["check_in", "check_out", "accommodation_amount"])).toBe("hostledger");
    expect(detectFormat(["foo", "bar"])).toBeNull();
  });
});

describe("parseBookingsCsv", () => {
  it("parses the HostLedger template", () => {
    const r = parseBookingsCsv(templateCsv());
    expect(r.format).toBe("hostledger");
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0].booking).toMatchObject({
      channel: "direct",
      checkIn: "2026-12-18",
      checkOut: "2026-12-21",
      accommodationPence: 36000,
      cleaningFeePence: 4500,
      listing: "Leith Flat",
    });
  });

  it("parses an Airbnb reservations export with US dates", () => {
    const csv = [
      '"Confirmation code","Status","Guest name","# of adults","# of children","# of infants","Start date","End date","# of nights","Booked","Listing","Earnings"',
      '"HMABC123","Confirmed","Ana Ruiz","2","1","0","12/18/2026","12/22/2026","4","10/30/2026","Leith Flat","£512.40"',
      '"HMXYZ999","Canceled by guest","Bob","1","0","0","01/05/2027","01/07/2027","2","11/01/2026","Leith Flat","£0.00"',
    ].join("\n");
    const r = parseBookingsCsv(csv);
    expect(r.format).toBe("airbnb_reservations");
    expect(r.dateOrder).toBe("mdy");
    expect(r.rows[0].booking).toMatchObject({
      reference: "HMABC123",
      checkIn: "2026-12-18",
      checkOut: "2026-12-22",
      bookingDate: "2026-10-30",
      adults: 2,
      children: 1,
      accommodationPence: 51240,
      status: "confirmed",
    });
    expect(r.rows[1].booking?.status).toBe("cancelled");
  });

  it("parses Airbnb transaction history and skips payouts", () => {
    const csv = [
      "Date,Type,Confirmation code,Booking date,Start date,Nights,Guest,Listing,Details,Amount,Paid out,Cleaning fee,Gross earnings",
      "15/08/2026,Reservation,HM111,01/07/2026,14/08/2026,3,Kim,Old Town Studio,,380.00,,50.00,430.00",
      "16/08/2026,Payout,,,,,,,,,380.00,,",
    ].join("\n");
    const r = parseBookingsCsv(csv);
    expect(r.format).toBe("airbnb_transactions");
    expect(r.rows[0].booking).toMatchObject({
      checkIn: "2026-08-14",
      checkOut: "2026-08-17",
      accommodationPence: 38000,
      cleaningFeePence: 5000,
    });
    expect(r.rows[1].skipped).toMatch(/Payout/);
  });

  it("parses a Booking.com export", () => {
    const csv = [
      "Book number,Booked by,Guest name(s),Check-in,Check-out,Booked on,Status,Persons,Adults,Children,Price,Commission amount",
      "4012345678,Lee,Sam Lee,2027-02-01,2027-02-04,2026-11-20 09:12:44,ok,3,2,1,345.00 GBP,51.75 GBP",
      "4012345679,Kay,Kay Ng,2027-02-10,2027-02-12,2026-11-21 10:00:00,no_show,2,2,0,200.00 GBP,30.00 GBP",
    ].join("\n");
    const r = parseBookingsCsv(csv);
    expect(r.format).toBe("booking_com");
    expect(r.rows[0].booking).toMatchObject({
      reference: "4012345678",
      bookingDate: "2026-11-20",
      adults: 2,
      children: 1,
      accommodationPence: 34500,
    });
    expect(r.rows[1].booking?.status).toBe("no_show");
  });

  it("reports row errors instead of failing the whole file", () => {
    const csv = "check_in,check_out,accommodation_amount\n2027-01-05,2027-01-03,100\n2027-01-05,2027-01-06,abc";
    const r = parseBookingsCsv(csv);
    expect(r.rows[0].errors).toContain("Check-out is not after check-in.");
    expect(r.rows[1].errors).toContain("Accommodation amount isn't a number.");
  });

  it("explains an unrecognised file", () => {
    expect(parseBookingsCsv("a,b\n1,2").error).toMatch(/couldn't recognise/);
    expect(parseBookingsCsv("").error).toMatch(/empty/);
  });

  it("honours an explicit date order", () => {
    const csv = "check_in,check_out,accommodation_amount\n03/04/2027,05/04/2027,100";
    expect(parseBookingsCsv(csv, { dateOrder: "mdy" }).rows[0].booking?.checkIn).toBe("2027-03-04");
    const auto = parseBookingsCsv(csv);
    expect(auto.rows[0].booking?.checkIn).toBe("2027-04-03");
    expect(auto.fileWarnings[0]).toMatch(/day\/month/);
  });
});
