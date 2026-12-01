import { describe, expect, it } from "vitest";
import { monthlyPence } from "./plans";

describe("monthlyPence", () => {
  it("charges a flat £7 per property, however many", () => {
    expect(monthlyPence("host", 1)).toBe(700);
    expect(monthlyPence("host", 5)).toBe(3500);
    expect(monthlyPence("host", 6)).toBe(4200);
    expect(monthlyPence("host", 20)).toBe(14000);
  });
  it("never bills less than one property", () => {
    expect(monthlyPence("host", 0)).toBe(700);
  });
});
