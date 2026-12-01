import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase, setDb } from "@/lib/db";
import { consumeAuthToken, createAuthToken, createUser, findUserById, markEmailVerified, peekAuthToken } from "./repo";

let userId: string;
beforeEach(() => {
  setDb(openDatabase(":memory:"));
  userId = createUser({ email: "a@b.co", name: "A", passwordHash: "x" }).id;
});

describe("emailed tokens", () => {
  it("works once and only once", () => {
    const t = createAuthToken(userId, "reset")!;
    expect(peekAuthToken(t, "reset")).toBe(userId);
    expect(consumeAuthToken(t, "reset")).toBe(userId);
    expect(consumeAuthToken(t, "reset")).toBeNull();
  });

  it("can't be used for a different purpose", () => {
    const t = createAuthToken(userId, "verify")!;
    expect(consumeAuthToken(t, "reset")).toBeNull();
    expect(consumeAuthToken(t, "verify")).toBe(userId);
  });

  it("expires: reset after 1 hour, verify after 3 days", () => {
    const now = new Date("2026-12-01T10:00:00Z");
    const reset = createAuthToken(userId, "reset", now)!;
    const verify = createAuthToken(userId, "verify", now)!;
    expect(peekAuthToken(reset, "reset", new Date("2026-12-01T10:59:00Z"))).toBe(userId);
    expect(peekAuthToken(reset, "reset", new Date("2026-12-01T11:01:00Z"))).toBeNull();
    expect(peekAuthToken(verify, "verify", new Date("2026-12-04T09:00:00Z"))).toBe(userId);
    expect(peekAuthToken(verify, "verify", new Date("2026-12-04T11:00:00Z"))).toBeNull();
  });

  it("rejects made-up tokens", () => {
    expect(peekAuthToken("nope", "reset")).toBeNull();
  });

  it("stops after 5 requests in an hour", () => {
    const now = new Date("2026-12-01T10:00:00Z");
    for (let i = 0; i < 5; i++) expect(createAuthToken(userId, "reset", now)).not.toBeNull();
    expect(createAuthToken(userId, "reset", now)).toBeNull();
    expect(createAuthToken(userId, "reset", new Date("2026-12-01T11:30:00Z"))).not.toBeNull();
  });

  it("verifying an email sticks and keeps the first timestamp", () => {
    expect(findUserById(userId)!.emailVerifiedAt).toBeNull();
    markEmailVerified(userId);
    const first = findUserById(userId)!.emailVerifiedAt;
    expect(first).not.toBeNull();
    markEmailVerified(userId);
    expect(findUserById(userId)!.emailVerifiedAt).toBe(first);
  });
});

import { addContactMessage } from "./repo";
describe("contact form limits", () => {
  it("allows 3 an hour per email, then pauses", () => {
    const now = new Date("2026-12-01T10:00:00Z");
    const m = { name: "N", email: "Spam@x.co", message: "hello there friend" };
    expect([1, 2, 3].map(() => addContactMessage(m, now))).toEqual(["saved", "saved", "saved"]);
    expect(addContactMessage({ ...m, email: "spam@X.co" }, now)).toBe("limited");
    expect(addContactMessage({ ...m, email: "other@x.co" }, now)).toBe("saved");
    expect(addContactMessage(m, new Date("2026-12-01T11:30:00Z"))).toBe("saved");
  });
});
