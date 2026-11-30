import { describe, expect, it } from "vitest";
import { addMonths, diffDays, isISODate, nightsOf, parseLooseDate } from "./dates";
import { parseMoney, penceToDecimal } from "./money";

describe("dates", () => {
  it("validates ISO dates", () => {
    expect(isISODate("2027-02-28")).toBe(true);
    expect(isISODate("2027-02-29")).toBe(false);
    expect(isISODate("28/02/2027")).toBe(false);
  });

  it("lists the nights of a stay", () => {
    expect(nightsOf("2026-12-30", "2027-01-02")).toEqual(["2026-12-30", "2026-12-31", "2027-01-01"]);
    expect(diffDays("2026-12-30", "2027-01-02")).toBe(3);
  });

  it("adds months without overflowing short months", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
  });

  it("parses the date formats found in exports and emails", () => {
    expect(parseLooseDate("2027-03-12")).toBe("2027-03-12");
    expect(parseLooseDate("12/03/2027")).toBe("2027-03-12");
    expect(parseLooseDate("03/12/2027", { preferUS: true })).toBe("2027-03-12");
    expect(parseLooseDate("25/12/2026", { preferUS: true })).toBe("2026-12-25");
    expect(parseLooseDate("Fri, 12 March 2027")).toBe("2027-03-12");
    expect(parseLooseDate("March 12th, 2027")).toBe("2027-03-12");
    expect(parseLooseDate("not a date")).toBeNull();
  });
});

describe("money", () => {
  it("parses money in different formats", () => {
    expect(parseMoney("£1,234.50")).toBe(123450);
    expect(parseMoney("245.00 GBP")).toBe(24500);
    expect(parseMoney("GBP 12")).toBe(1200);
    expect(parseMoney("(15.00)")).toBe(-1500);
    expect(parseMoney("")).toBeNull();
    expect(parseMoney("abc")).toBeNull();
  });
  it("formats pence for CSV", () => {
    expect(penceToDecimal(123405)).toBe("1234.05");
    expect(penceToDecimal(-5)).toBe("-0.05");
  });
});
