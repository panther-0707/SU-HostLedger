import {
  applySubscription,
  findUserById,
  findUserByStripeCustomer,
  listProperties,
  type User,
} from "@/lib/data/repo";
import { isPlanId } from "./plans";
import {
  billingEnabled,
  getSubscription as fetchSubscription,
  periodEndOf,
  planForPriceId,
  setSubscriptionQuantity,
  type StripeSubscription,
} from "./stripe";

export interface StripeEvent {
  id: string;
  type: string;
  data: { object: Record<string, unknown> };
}

interface Deps {
  getSubscription: (id: string) => Promise<StripeSubscription>;
}

function userFor(sub: StripeSubscription): User | null {
  const byMeta = sub.metadata?.user_id ? findUserById(sub.metadata.user_id) : null;
  return byMeta ?? findUserByStripeCustomer(sub.customer);
}

function record(user: User, sub: StripeSubscription): void {
  const item = sub.items.data[0];
  const plan = planForPriceId(item?.price?.id) ?? (isPlanId(sub.metadata?.plan) ? sub.metadata!.plan! : null);
  applySubscription(user.id, {
    customerId: sub.customer,
    subscriptionId: sub.id,
    status: sub.status,
    plan,
    quantity: item?.quantity ?? null,
    periodEnd: periodEndOf(sub),
  });
}

/** Applies a verified Stripe event to our database. Unknown event types are ignored. */
export async function handleStripeEvent(event: StripeEvent, deps: Deps = { getSubscription: fetchSubscription }): Promise<void> {
  const obj = event.data.object;
  switch (event.type) {
    case "checkout.session.completed": {
      if (obj.mode !== "subscription" || typeof obj.subscription !== "string") return;
      const sub = await deps.getSubscription(obj.subscription);
      const userId = typeof obj.client_reference_id === "string" ? obj.client_reference_id : sub.metadata?.user_id;
      const user = userId ? findUserById(userId) : findUserByStripeCustomer(sub.customer);
      if (user) record(user, sub);
      return;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const sub = obj as unknown as StripeSubscription;
      const user = userFor(sub);
      if (user) record(user, event.type === "customer.subscription.deleted" ? { ...sub, status: "canceled" } : sub);
      return;
    }
  }
}

/**
 * Bills for one unit per property. Call after adding or removing a property.
 * Never throws: a Stripe hiccup mustn't stop someone adding a flat.
 */
export async function syncSubscriptionQuantity(userId: string): Promise<void> {
  try {
    const user = findUserById(userId);
    if (!user?.stripeSubscriptionId || !billingEnabled()) return;
    await setSubscriptionQuantity(user.stripeSubscriptionId, Math.max(1, listProperties(userId).length));
  } catch (e) {
    console.error("Could not update Stripe quantity", e);
  }
}
