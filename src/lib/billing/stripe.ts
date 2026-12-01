import { createHmac, timingSafeEqual } from "node:crypto";
import { PLANS, type PlanId } from "./plans";

const API = "https://api.stripe.com/v1";

export function billingEnabled(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_HOST && process.env.STRIPE_PRICE_HOST_MTD);
}

export function priceIdFor(plan: PlanId): string {
  return process.env[PLANS[plan].priceEnv] ?? "";
}

export function planForPriceId(priceId: string | undefined | null): PlanId | null {
  if (!priceId) return null;
  if (priceId === process.env.STRIPE_PRICE_HOST) return "host";
  if (priceId === process.env.STRIPE_PRICE_HOST_MTD) return "host_mtd";
  return null;
}

/** Stripe wants form-encoded bodies with bracketed keys for nested values. */
export function encodeForm(params: Record<string, unknown>, prefix = ""): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) {
      v.forEach((item, i) => {
        if (item !== null && typeof item === "object") parts.push(encodeForm(item as Record<string, unknown>, `${key}[${i}]`));
        else parts.push(`${encodeURIComponent(`${key}[${i}]`)}=${encodeURIComponent(String(item))}`);
      });
    } else if (typeof v === "object") {
      parts.push(encodeForm(v as Record<string, unknown>, key));
    } else {
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
    }
  }
  return parts.filter(Boolean).join("&");
}

export class StripeError extends Error {}

async function call<T>(method: "GET" | "POST", path: string, params?: Record<string, unknown>): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new StripeError("Stripe isn't configured.");
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: method === "POST" && params ? encodeForm(params) : undefined,
  });
  const json = (await res.json()) as T & { error?: { message?: string } };
  if (!res.ok) throw new StripeError(json.error?.message ?? `Stripe returned ${res.status}`);
  return json;
}

export interface CheckoutInput {
  userId: string;
  email: string;
  customerId: string | null;
  plan: PlanId;
  quantity: number;
  successUrl: string;
  cancelUrl: string;
}

export async function createCheckoutSession(i: CheckoutInput): Promise<string> {
  const session = await call<{ url: string }>("POST", "/checkout/sessions", {
    mode: "subscription",
    client_reference_id: i.userId,
    ...(i.customerId ? { customer: i.customerId } : { customer_email: i.email }),
    line_items: [{ price: priceIdFor(i.plan), quantity: Math.max(1, i.quantity) }],
    subscription_data: { metadata: { user_id: i.userId, plan: i.plan } },
    allow_promotion_codes: true,
    success_url: i.successUrl,
    cancel_url: i.cancelUrl,
  });
  return session.url;
}

export async function createPortalSession(customerId: string, returnUrl: string): Promise<string> {
  const s = await call<{ url: string }>("POST", "/billing_portal/sessions", { customer: customerId, return_url: returnUrl });
  return s.url;
}

export interface StripeSubscription {
  id: string;
  customer: string;
  status: string;
  metadata?: { user_id?: string; plan?: string };
  current_period_end?: number;
  items: { data: { id: string; quantity?: number; current_period_end?: number; price?: { id?: string } }[] };
}

export function getSubscription(id: string): Promise<StripeSubscription> {
  return call<StripeSubscription>("GET", `/subscriptions/${encodeURIComponent(id)}`);
}

/** Keeps the billed quantity equal to the number of properties. */
export async function setSubscriptionQuantity(subscriptionId: string, quantity: number): Promise<void> {
  const sub = await getSubscription(subscriptionId);
  const item = sub.items.data[0];
  if (!item || item.quantity === quantity) return;
  await call("POST", `/subscription_items/${encodeURIComponent(item.id)}`, { quantity, proration_behavior: "create_prorations" });
}

/**
 * Checks a webhook really came from Stripe: the Stripe-Signature header holds a
 * timestamp and one or more HMAC-SHA256 signatures of "<timestamp>.<raw body>".
 */
export function verifyStripeSignature(
  rawBody: string,
  header: string | null,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = 300,
): boolean {
  if (!header) return false;
  const parts = header.split(",").map((p) => p.trim().split("="));
  const t = parts.find(([k]) => k === "t")?.[1];
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || sigs.length === 0 || !/^\d+$/.test(t)) return false;
  if (Math.abs(nowSeconds - Number(t)) > toleranceSeconds) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  const exp = Buffer.from(expected, "hex");
  return sigs.some((s) => {
    const got = Buffer.from(s, "hex");
    return got.length === exp.length && timingSafeEqual(got, exp);
  });
}

export function periodEndOf(sub: StripeSubscription): string | null {
  const ts = sub.items.data[0]?.current_period_end ?? sub.current_period_end;
  return ts ? new Date(ts * 1000).toISOString() : null;
}
