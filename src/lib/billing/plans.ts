export type PlanId = "host" | "host_mtd";

export const TRIAL_DAYS = 30;

/** Properties 1 to FULL_PRICE_UP_TO cost the full rate; every property after that costs the lower rate. */
export const FULL_PRICE_UP_TO = 5;

export const PLANS: Record<
  PlanId,
  { name: string; pricePence: number; extraPricePence: number; priceEnv: string; blurb: string }
> = {
  host: {
    name: "Host",
    pricePence: 900,
    extraPricePence: 600,
    priceEnv: "STRIPE_PRICE_HOST",
    blurb: "Levy returns, registers, licences and deadline reminders.",
  },
  host_mtd: {
    name: "Host + MTD",
    pricePence: 1400,
    extraPricePence: 1000,
    priceEnv: "STRIPE_PRICE_HOST_MTD",
    blurb: "Everything in Host, plus Making Tax Digital quarterly figures.",
  },
};

export function isPlanId(v: unknown): v is PlanId {
  return v === "host" || v === "host_mtd";
}

/** Monthly price in pence for a number of properties: full rate for the first five, lower rate after. Matches the Stripe tiers. */
export function monthlyPence(plan: PlanId, properties: number): number {
  const n = Math.max(1, Math.floor(properties));
  const p = PLANS[plan];
  return Math.min(n, FULL_PRICE_UP_TO) * p.pricePence + Math.max(0, n - FULL_PRICE_UP_TO) * p.extraPricePence;
}
