import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase, setDb } from "@/lib/db";
import { createProperty, createUser, markEmailVerified, setRemindersEnabled } from "@/lib/data/repo";
import type { ComplianceAlert } from "@/lib/compliance/calendar";
import type { Email } from "@/lib/email/send";
import { runReminders } from "./run";
import { selectReminders, stageFor } from "./select";

const alert = (o: Partial<ComplianceAlert>): ComplianceAlert => ({
  id: "levy-edinburgh-2026-Q3",
  kind: "levy_return",
  severity: "soon",
  date: "2026-12-10",
  title: "Edinburgh levy return",
  body: "Due soon",
  href: "/dashboard/returns",
  propertyIds: [],
  ...o,
});

describe("stageFor", () => {
  it("maps days to stages", () => {
    expect(stageFor("2026-12-30", "2026-12-01")).toBeNull();
    expect(stageFor("2026-12-15", "2026-12-01")).toBe("14");
    expect(stageFor("2026-12-08", "2026-12-01")).toBe("7");
    expect(stageFor("2026-12-02", "2026-12-01")).toBe("1");
    expect(stageFor("2026-12-01", "2026-12-01")).toBe("1");
    expect(stageFor("2026-11-30", "2026-12-01")).toBe("overdue");
  });
});

describe("selectReminders", () => {
  it("skips done and info alerts and ones with no date", () => {
    const got = selectReminders(
      [alert({ severity: "done" }), alert({ id: "b", severity: "info" }), alert({ id: "c", date: null })],
      "2026-12-05",
      new Set(),
    );
    expect(got).toEqual([]);
  });

  it("doesn't repeat a stage that was already sent, but does send the next", () => {
    const a = alert({});
    const first = selectReminders([a], "2026-12-03", new Set());
    expect(first).toHaveLength(1);
    expect(selectReminders([a], "2026-12-04", new Set([first[0].key]))).toHaveLength(0); // still the 7-day stage
    expect(selectReminders([a], "2026-12-09", new Set([first[0].key]))).toHaveLength(1); // now the 1-day stage
  });
});

describe("runReminders", () => {
  let userId: string;
  const sent: Email[] = [];
  const send = async (e: Email) => {
    sent.push(e);
    return { ok: true };
  };

  beforeEach(() => {
    sent.length = 0;
    setDb(openDatabase(":memory:"));
    userId = createUser({ email: "host@x.co", name: "Hana Host", passwordHash: "x" }).id;
    createProperty(userId, {
      name: "Flat",
      address: "1 Road",
      postcode: "EH1 1AA",
      jurisdictionId: "edinburgh",
      accommodationType: "self_catering",
      vatRegistered: false,
      pricesIncludeVat: false,
      licenceNumber: "L1",
      licenceExpiry: "2026-12-10",
      registrationNumber: null,
    });
  });

  it("doesn't email unconfirmed addresses", async () => {
    const s = await runReminders("2026-12-05", send);
    expect(s.emailsSent).toBe(0);
    expect(sent).toHaveLength(0);
  });

  it("sends one digest, then nothing on a repeat run the same day", async () => {
    markEmailVerified(userId);
    const s1 = await runReminders("2026-12-05", send);
    expect(s1.emailsSent).toBe(1);
    expect(sent[0].to).toBe("host@x.co");
    expect(sent[0].text).toMatch(/licence/i);
    expect(sent[0].text).toContain("Hana");
    const s2 = await runReminders("2026-12-05", send);
    expect(s2.emailsSent).toBe(0);
  });

  it("respects the opt-out", async () => {
    markEmailVerified(userId);
    setRemindersEnabled(userId, false);
    expect((await runReminders("2026-12-05", send)).emailsSent).toBe(0);
  });

  it("retries tomorrow when sending fails", async () => {
    markEmailVerified(userId);
    const fail = await runReminders("2026-12-05", async () => ({ ok: false }));
    expect(fail.failures).toBe(1);
    expect((await runReminders("2026-12-06", send)).emailsSent).toBe(1);
  });
});
