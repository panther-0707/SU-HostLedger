import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase, setDb } from "@/lib/db";
import { accessFor } from "@/lib/billing/access";
import { checkPromoCode, createPromoCode, createUser, findUserById, redeemPromoCode } from "./repo";

let uid: string;
let uid2: string;

beforeEach(() => {
  setDb(openDatabase(":memory:"));
  uid = createUser({ email: "a@example.com", name: "A", passwordHash: "x" }).id;
  uid2 = createUser({ email: "b@example.com", name: "B", passwordHash: "x" }).id;
});

describe("promo codes", () => {
  it("extends the trial from today and ignores case and spaces", () => {
    createPromoCode({ code: "edinburgh", trialDays: 90 });
    const r = redeemPromoCode(uid, " Edin burgh ", "2026-12-01");
    expect(r).toMatchObject({ ok: true, trialEndsOn: "2027-03-01", days: 90 });
    const user = findUserById(uid)!;
    expect(user.promoCode).toBe("EDINBURGH");
    expect(accessFor(user, "2027-02-28")).toMatchObject({ state: "trial", canWrite: true });
    expect(accessFor(user, "2027-03-02")).toMatchObject({ state: "expired", canWrite: false });
  });

  it("only works once per account", () => {
    createPromoCode({ code: "ONE", trialDays: 30 });
    createPromoCode({ code: "TWO", trialDays: 30 });
    expect(redeemPromoCode(uid, "ONE", "2026-12-01").ok).toBe(true);
    expect(redeemPromoCode(uid, "TWO", "2026-12-01").ok).toBe(false);
  });

  it("stops at max uses and after expiry", () => {
    createPromoCode({ code: "LIMITED", trialDays: 90, maxUses: 1 });
    expect(redeemPromoCode(uid, "LIMITED", "2026-12-01").ok).toBe(true);
    expect(redeemPromoCode(uid2, "LIMITED", "2026-12-01").ok).toBe(false);
    createPromoCode({ code: "OLD", trialDays: 90, expiresOn: "2026-11-30" });
    expect(checkPromoCode("OLD", "2026-12-01").ok).toBe(false);
    expect(checkPromoCode("NOPE", "2026-12-01").ok).toBe(false);
  });

  it("never shortens the standard trial", () => {
    createPromoCode({ code: "TINY", trialDays: 5 });
    redeemPromoCode(uid, "TINY", "2026-12-01");
    const user = findUserById(uid)!;
    expect(accessFor({ ...user, createdAt: "2026-12-01 10:00:00" }, "2026-12-20").state).toBe("trial");
  });

  it("rejects bad codes", () => {
    expect(() => createPromoCode({ code: "a", trialDays: 90 })).toThrow();
    expect(() => createPromoCode({ code: "GOOD", trialDays: 0 })).toThrow();
  });
});
