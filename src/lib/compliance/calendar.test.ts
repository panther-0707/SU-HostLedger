import { describe, expect, it } from "vitest";
import { buildCalendar, severityFor, type CalendarInput, type CalendarProperty } from "./calendar";

const prop = (o: Partial<CalendarProperty>): CalendarProperty => ({
  id: "p1",
  name: "Leith Flat",
  jurisdictionId: "edinburgh",
  licenceNumber: "EH-12345-F",
  licenceExpiry: null,
  registrationNumber: null,
  ...o,
});

const input = (o: Partial<CalendarInput>): CalendarInput => ({
  today: "2026-11-30",
  properties: [prop({})],
  filedPeriods: new Set(),
  paidPeriods: new Set(),
  mtdMandatedFrom: null,
  ...o,
});

describe("severityFor", () => {
  it("grades deadlines", () => {
    expect(severityFor("2026-11-29", "2026-11-30")).toBe("overdue");
    expect(severityFor("2026-12-10", "2026-11-30")).toBe("soon");
    expect(severityFor("2027-01-30", "2026-11-30")).toBe("upcoming");
  });
});

describe("buildCalendar", () => {
  it("lists Edinburgh returns and flags an unfiled overdue one", () => {
    const alerts = buildCalendar(input({}));
    const q3 = alerts.find((a) => a.id === "return-edinburgh|2026-Q3");
    expect(q3?.severity).toBe("overdue");
    expect(q3?.date).toBe("2026-10-30");
    const q3pay = alerts.find((a) => a.id === "payment-edinburgh|2026-Q3");
    expect(q3pay?.severity).toBe("overdue");
    const q4 = alerts.find((a) => a.id === "return-edinburgh|2026-Q4");
    expect(q4?.severity).toBe("upcoming");
    expect(q4?.date).toBe("2027-01-30");
    expect(alerts[0].severity).toBe("overdue");
  });

  it("marks filed and paid periods as done", () => {
    const alerts = buildCalendar(
      input({ filedPeriods: new Set(["edinburgh|2026-Q3"]), paidPeriods: new Set(["edinburgh|2026-Q3"]) }),
    );
    expect(alerts.find((a) => a.id === "return-edinburgh|2026-Q3")?.severity).toBe("done");
    expect(alerts.find((a) => a.id === "payment-edinburgh|2026-Q3")?.severity).toBe("done");
  });

  it("warns Glasgow hosts the levy is coming and already applies to new bookings", () => {
    const alerts = buildCalendar(input({ properties: [prop({ jurisdictionId: "glasgow" })] }));
    expect(alerts.find((a) => a.id === "start-glasgow")?.date).toBe("2027-01-25");
    expect(alerts.find((a) => a.id === "charge-glasgow")).toBeTruthy();
  });

  it("asks Welsh and English hosts to register", () => {
    const alerts = buildCalendar(
      input({
        properties: [
          prop({ id: "w", name: "Pontcanna House", jurisdictionId: "cardiff", licenceNumber: null }),
          prop({ id: "e", name: "St Ives Cottage", jurisdictionId: "england", licenceNumber: null }),
        ],
      }),
    );
    const wales = alerts.find((a) => a.kind === "registration" && a.propertyIds.includes("w"));
    expect(wales?.date).toBe("2027-03-31");
    expect(alerts.find((a) => a.kind === "registration" && a.propertyIds.includes("e"))).toBeTruthy();
    // No Scottish licence nag for non-Scottish properties
    expect(alerts.some((a) => a.kind === "licence")).toBe(false);
  });

  it("stops asking once a registration number is saved", () => {
    const alerts = buildCalendar(
      input({ properties: [prop({ jurisdictionId: "wales_other", registrationNumber: "WRA-123" })] }),
    );
    expect(alerts.some((a) => a.kind === "registration")).toBe(false);
  });

  it("reminds about Scottish licences", () => {
    const missing = buildCalendar(input({ properties: [prop({ licenceNumber: null })] }));
    expect(missing.some((a) => a.id === "licence-missing-p1")).toBe(true);
    const expiring = buildCalendar(input({ properties: [prop({ licenceExpiry: "2027-01-15" })] }));
    expect(expiring.find((a) => a.id === "licence-expiry-p1")?.severity).toBe("soon");
  });

  it("adds MTD deadlines once MTD applies", () => {
    const alerts = buildCalendar(input({ mtdMandatedFrom: "2026-04-06", today: "2027-01-28" }));
    const q3 = alerts.find((a) => a.id === "mtd-2026-q3");
    expect(q3?.date).toBe("2027-02-07");
    expect(q3?.severity).toBe("soon");
  });
});
