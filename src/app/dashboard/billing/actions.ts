"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { listProperties, redeemPromoCode } from "@/lib/data/repo";
import { formatDate, todayUK } from "@/lib/dates";
import { SELLABLE_PLANS, isPlanId } from "@/lib/billing/plans";
import { billingEnabled, createCheckoutSession, createPortalSession, StripeError } from "@/lib/billing/stripe";
import { appUrl } from "@/lib/site";

export interface BillingState {
  error?: string;
  message?: string;
}

function base(): string {
  return appUrl();
}

export async function startCheckout(_prev: BillingState, formData: FormData): Promise<BillingState> {
  const user = await requireUser();
  const plan = formData.get("plan");
  if (!isPlanId(plan) || !SELLABLE_PLANS.includes(plan)) return { error: "Pick a plan." };
  if (!billingEnabled()) return { error: "Payments aren't switched on yet." };
  let url: string;
  try {
    url = await createCheckoutSession({
      userId: user.id,
      email: user.email,
      customerId: user.stripeCustomerId,
      plan,
      quantity: listProperties(user.id).length,
      successUrl: `${base()}/dashboard/billing?checkout=success`,
      cancelUrl: `${base()}/dashboard/billing?checkout=cancelled`,
    });
  } catch (e) {
    console.error("Checkout failed", e);
    return { error: e instanceof StripeError ? `Stripe said: ${e.message}` : "Couldn't start checkout. Try again in a moment." };
  }
  redirect(url);
}

export async function openPortal(): Promise<void> {
  const user = await requireUser();
  if (!user.stripeCustomerId || !billingEnabled()) redirect("/dashboard/billing");
  let url: string;
  try {
    url = await createPortalSession(user.stripeCustomerId!, `${base()}/dashboard/billing`);
  } catch (e) {
    console.error("Portal failed", e);
    redirect("/dashboard/billing?checkout=error");
  }
  redirect(url);
}

export async function redeemPromo(_prev: BillingState, formData: FormData): Promise<BillingState> {
  const user = await requireUser();
  const code = String(formData.get("promo") ?? "").trim().slice(0, 60);
  if (!code) return { error: "Enter your promo code." };
  const r = redeemPromoCode(user.id, code, todayUK());
  if (!r.ok) return { error: r.error };
  revalidatePath("/dashboard", "layout");
  return { message: `Code applied. Everything is free until ${formatDate(r.trialEndsOn, "long")}.` };
}
