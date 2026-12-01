import { describe, expect, it } from "vitest";
import { suggestJurisdiction } from "./postcodes";

describe("suggestJurisdiction", () => {
  it.each([
    ["EH6 6QW", "edinburgh"],
    ["eh1 1aa", "edinburgh"],
    ["EH66QW", "edinburgh"],
    ["EH6", "edinburgh"],
    ["EH21", "scotland_other"],
    ["EH30 9TB", "edinburgh"],
    ["EH21 7AA", "scotland_other"],
    ["G12 8QQ", "glasgow"],
    ["G81 1AA", "west_dunbartonshire"],
    ["AB10 1AB", "aberdeen"],
    ["FK8 1EJ", "stirling"],
    ["CF11 9LJ", "cardiff"],
    ["LL55 4UR", "wales_other"],
    ["TR26 1AA", "england"],
    ["SW1A 1AA", "england"],
    ["BT1 5GS", "northern_ireland"],
    ["TD15 1AA", null],
    ["nonsense", null],
  ])("%s -> %s", (pc, expected) => {
    expect(suggestJurisdiction(pc)).toBe(expected);
  });
});
