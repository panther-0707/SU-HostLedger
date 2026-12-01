export type PlanId = "host" | "host_mtd";

export const TRIAL_DAYS = 30;

export const PLANS: Record<PlanId, { name: string; pricePence: number; priceEnv: string; blurb: string }> = {
  host: {
    name: "Host",
    pricePence: 900,
    priceEnv: "STRIPE_PRICE_HOST",
    blurb: "Levy returns, registers, licences and deadline reminders.",
  },
  host_mtd: {
    name: "Host + MTD",
    pricePence: 1400,
    priceEnv: "STRIPE_PRICE_HOST_MTD",
    blurb: "Everything in Host, plus Making Tax Digital quarterly figures.",
  },
};

export function isPlanId(v: unknown): v is PlanId {
  return v === "host" || v === "host_mtd";
}
