import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { encodeForm, verifyStripeSignature } from "./stripe";

describe("encodeForm", () => {
  it("encodes nested objects and arrays the way Stripe expects", () => {
    const s = decodeURIComponent(
      encodeForm({
        mode: "subscription",
        line_items: [{ price: "price_1", quantity: 3 }],
        subscription_data: { metadata: { user_id: "u1" } },
        skipped: undefined,
      }),
    );
    expect(s.split("&").sort()).toEqual(
      ["line_items[0][price]=price_1", "line_items[0][quantity]=3", "mode=subscription", "subscription_data[metadata][user_id]=u1"].sort(),
    );
  });

  it("escapes special characters", () => {
    expect(encodeForm({ customer_email: "a+b@x.com" })).toBe("customer_email=a%2Bb%40x.com");
  });
});

describe("verifyStripeSignature", () => {
  const secret = "whsec_test";
  const body = '{"id":"evt_1"}';
  const now = 1_800_000_000;
  const sign = (t: number, b = body, s = secret) => createHmac("sha256", s).update(`${t}.${b}`).digest("hex");

  it("accepts a correct signature", () => {
    expect(verifyStripeSignature(body, `t=${now},v1=${sign(now)}`, secret, now)).toBe(true);
  });
  it("accepts when any of several v1 signatures matches", () => {
    expect(verifyStripeSignature(body, `t=${now},v1=${"0".repeat(64)},v1=${sign(now)}`, secret, now)).toBe(true);
  });
  it("rejects a changed body", () => {
    expect(verifyStripeSignature(body + " ", `t=${now},v1=${sign(now)}`, secret, now)).toBe(false);
  });
  it("rejects the wrong secret", () => {
    expect(verifyStripeSignature(body, `t=${now},v1=${sign(now, body, "other")}`, secret, now)).toBe(false);
  });
  it("rejects an old timestamp (replay)", () => {
    expect(verifyStripeSignature(body, `t=${now - 600},v1=${sign(now - 600)}`, secret, now)).toBe(false);
  });
  it("rejects missing or malformed headers", () => {
    expect(verifyStripeSignature(body, null, secret, now)).toBe(false);
    expect(verifyStripeSignature(body, "garbage", secret, now)).toBe(false);
    expect(verifyStripeSignature(body, `t=${now},v1=zz`, secret, now)).toBe(false);
  });
});
