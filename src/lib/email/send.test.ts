import { beforeEach, describe, expect, it } from "vitest";
import { getDb, openDatabase, setDb } from "@/lib/db";
import { sendEmail } from "./send";
import { resetEmail, verifyEmail } from "./templates";

beforeEach(() => {
  delete process.env.SMTP_URL;
  delete process.env.RESEND_API_KEY;
  setDb(openDatabase(":memory:"));
});

describe("email", () => {
  it("with no provider configured, saves to the outbox instead of losing the message", async () => {
    const r = await sendEmail({ to: "a@b.co", subject: "Hi", text: "Body" });
    expect(r).toEqual({ ok: true, via: "outbox" });
    expect(getDb().prepare("SELECT to_email, subject FROM email_outbox").all()).toEqual([{ to_email: "a@b.co", subject: "Hi" }]);
  });

  it("builds links to the right pages", () => {
    process.env.APP_URL = "https://example.test/";
    expect(verifyEmail("a@b.co", "A", "tok").text).toContain("https://example.test/verify-email/tok");
    expect(resetEmail("a@b.co", "A", "tok").text).toContain("https://example.test/reset-password/tok");
  });
});
