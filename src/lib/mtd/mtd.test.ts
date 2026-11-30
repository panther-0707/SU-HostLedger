import { describe, expect, it } from "vitest";
import { finalDeclarationDue, mtdStatus, summariseTaxYear, taxQuarters, taxYearLabel, taxYearOf } from "./mtd";

describe("tax years", () => {
  it("starts on 6 April", () => {
    expect(taxYearOf("2027-04-05")).toBe(2026);
    expect(taxYearOf("2027-04-06")).toBe(2027);
    expect(taxYearLabel(2026)).toBe("2026/27");
  });

  it("has the standard quarterly update periods and deadlines", () => {
    const q = taxQuarters(2027);
    expect(q.map((x) => [x.start, x.end, x.updateDue])).toEqual([
      ["2027-04-06", "2027-07-05", "2027-08-07"],
      ["2027-07-06", "2027-10-05", "2027-11-07"],
      ["2027-10-06", "2028-01-05", "2028-02-07"],
      ["2028-01-06", "2028-04-05", "2028-05-07"],
    ]);
    expect(finalDeclarationDue(2027)).toBe("2029-01-31");
  });
});

describe("mtdStatus", () => {
  it("brings in people over £50k from April 2026", () => {
    expect(mtdStatus({ 2024: 5_500_000 }).mandatedFrom).toBe("2026-04-06");
  });
  it("brings in people over £30k from April 2027", () => {
    expect(mtdStatus({ 2024: 4_000_000, 2025: 3_200_000 }).mandatedFrom).toBe("2027-04-06");
  });
  it("brings in people over £20k from April 2028", () => {
    expect(mtdStatus({ 2026: 2_100_000 }).mandatedFrom).toBe("2028-04-06");
  });
  it("needs income over the threshold, not equal to it", () => {
    expect(mtdStatus({ 2026: 2_000_000 }).mandatedFrom).toBeNull();
  });
});

describe("summariseTaxYear", () => {
  it("totals each quarter and keeps running totals", () => {
    const s = summariseTaxYear(
      2027,
      [
        { date: "2027-04-10", amountPence: 100000, propertyId: "p" },
        { date: "2027-07-06", amountPence: 50000, propertyId: "p" },
        { date: "2028-04-06", amountPence: 99999, propertyId: "p" }, // next tax year
      ],
      [{ date: "2027-05-01", amountPence: 20000, category: "cleaning", propertyId: null }],
    );
    expect(s[0]).toMatchObject({ incomePence: 100000, expensesPence: 20000, profitPence: 80000 });
    expect(s[1]).toMatchObject({ incomePence: 50000, cumulativeIncomePence: 150000, cumulativeExpensesPence: 20000 });
    expect(s[3].cumulativeIncomePence).toBe(150000);
    expect(s[0].expensesByCategory).toEqual({ cleaning: 20000 });
  });
});
