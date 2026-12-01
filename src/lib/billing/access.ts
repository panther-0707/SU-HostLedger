import { addDays, diffDays, type ISODate } from "@/lib/dates";
import { TRIAL_DAYS, isPlanId, type PlanId } from "./plans";

export interface BillingUser {
  createdAt: string; // SQLite "YYYY-MM-DD HH:MM:SS" (UTC)
  subscriptionStatus: string | null;
  subscriptionPlan: string | null;
  /** Later end date set by a promo code. */
  trialEndsOn?: string | null;
  email?: string;
}

export type AccessState = "trial" | "active" | "past_due" | "expired";

export interface Access {
  state: AccessState;
  /** Can add properties, bookings, imports and expenses. Viewing, exports and filing are never blocked. */
  canWrite: boolean;
  /** The tax-quarter figures page. Included in every plan and never locked. */
  canUseMtd: boolean;
  plan: PlanId | null;
  trialEndsOn: ISODate;
  trialDaysLeft: number;
}

/** Stripe statuses that mean the customer is paying (or Stripe is still retrying a card). */
const PAYING = new Set(["active", "trialing"]);

export function trialEndsOn(createdAt: string): ISODate {
  return addDays(createdAt.slice(0, 10), TRIAL_DAYS);
}

export function accessFor(user: BillingUser, today: ISODate): Access {
  const standardEnd = trialEndsOn(user.createdAt);
  const trialEnd = user.trialEndsOn && user.trialEndsOn > standardEnd ? user.trialEndsOn : standardEnd;
  const trialDaysLeft = Math.max(0, diffDays(today, trialEnd));
  const plan = isPlanId(user.subscriptionPlan) ? user.subscriptionPlan : null;
  const status = user.subscriptionStatus;

  if (status && PAYING.has(status)) {
    return { state: "active", canWrite: true, canUseMtd: true, plan, trialEndsOn: trialEnd, trialDaysLeft };
  }
  // Card failed: keep working while Stripe retries, so a bank hiccup doesn't lock someone out of a deadline.
  if (status === "past_due" || status === "unpaid") {
    return { state: "past_due", canWrite: true, canUseMtd: true, plan, trialEndsOn: trialEnd, trialDaysLeft };
  }
  if (today <= trialEnd) {
    return { state: "trial", canWrite: true, canUseMtd: true, plan: null, trialEndsOn: trialEnd, trialDaysLeft };
  }
  return { state: "expired", canWrite: false, canUseMtd: true, plan: null, trialEndsOn: trialEnd, trialDaysLeft: 0 };
}

export const READ_ONLY_MESSAGE =
  "Your free trial has ended, so adding new data is switched off. Pick a plan in Billing to carry on. You can still view, download and file everything.";
