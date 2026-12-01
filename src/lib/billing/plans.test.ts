import { describe, expect, it } from "vitest";
import { monthlyPence } from "./plans";

describe("monthlyPence", () => {
  it("charges the full rate for up to five properties", () => {
    expect(monthlyPence("host", 1)).toBe(900);
    expect(monthlyPence("host", 5)).toBe(4500);
    expect(monthlyPence("host_mtd", 3)).toBe(4200);
  });
  it("charges the lower rate only for properties after the fifth", () => {
    expect(monthlyPence("host", 6)).toBe(5100); // 5 x 9 + 1 x 6
    expect(monthlyPence("host", 10)).toBe(7500); // 5 x 9 + 5 x 6
    expect(monthlyPence("host_mtd", 8)).toBe(7000 + 3000);
  });
  it("never bills less than one property", () => {
    expect(monthlyPence("host", 0)).toBe(900);
  });
});
