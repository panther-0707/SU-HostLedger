import { describe, expect, it } from "vitest";
import { accessFor, trialEndsOn } from "./access";

const base = { createdAt: "2026-12-01 10:00:00", subscriptionStatus: null, subscriptionPlan: null };

describe("accessFor", () => {
  it("gives a new account 30 days with everything on", () => {
    expect(trialEndsOn(base.createdAt)).toBe("2026-12-31");
    const a = accessFor(base, "2026-12-01");
    expect(a).toMatchObject({ state: "trial", canWrite: true, canUseMtd: true, trialDaysLeft: 30 });
  });

  it("still works on the last day of the trial", () => {
    expect(accessFor(base, "2026-12-31")).toMatchObject({ state: "trial", canWrite: true, trialDaysLeft: 0 });
  });

  it("goes read-only the day after, but can still see its tax figures", () => {
    const a = accessFor(base, "2027-01-01");
    expect(a).toMatchObject({ state: "expired", canWrite: false, canUseMtd: true });
  });

  it("a Host subscription can write and includes the tax figures", () => {
    const a = accessFor({ ...base, subscriptionStatus: "active", subscriptionPlan: "host" }, "2027-03-01");
    expect(a).toMatchObject({ state: "active", canWrite: true, canUseMtd: true, plan: "host" });
  });

  it("Host + MTD includes MTD", () => {
    const a = accessFor({ ...base, subscriptionStatus: "active", subscriptionPlan: "host_mtd" }, "2027-03-01");
    expect(a.canUseMtd).toBe(true);
  });

  it("keeps working while a failed card is retried", () => {
    const a = accessFor({ ...base, subscriptionStatus: "past_due", subscriptionPlan: "host" }, "2027-03-01");
    expect(a).toMatchObject({ state: "past_due", canWrite: true });
  });

  it("a cancelled subscription after the trial is read-only", () => {
    const a = accessFor({ ...base, subscriptionStatus: "canceled", subscriptionPlan: "host" }, "2027-03-01");
    expect(a).toMatchObject({ state: "expired", canWrite: false });
  });

  it("a cancelled subscription inside the trial window is still in trial", () => {
    expect(accessFor({ ...base, subscriptionStatus: "canceled", subscriptionPlan: "host" }, "2026-12-10").state).toBe("trial");
  });
});
