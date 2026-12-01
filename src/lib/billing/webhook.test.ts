import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase, setDb } from "@/lib/db";
import { createUser, findUserById, recordStripeEvent } from "@/lib/data/repo";
import { handleStripeEvent, type StripeEvent } from "./webhook";
import type { StripeSubscription } from "./stripe";

process.env.STRIPE_PRICE_HOST = "price_host";
process.env.STRIPE_PRICE_HOST_MTD = "price_mtd";

let userId: string;
beforeEach(() => {
  setDb(openDatabase(":memory:"));
  userId = createUser({ email: "a@b.co", name: "A", passwordHash: "x" }).id;
});

const sub = (o: Partial<StripeSubscription> = {}): StripeSubscription => ({
  id: "sub_1",
  customer: "cus_1",
  status: "active",
  metadata: { user_id: userId },
  items: { data: [{ id: "si_1", quantity: 3, current_period_end: 1_800_000_000, price: { id: "price_host" } }] },
  ...o,
});

describe("stripe events", () => {
  it("checkout completion activates the plan and stores the customer", async () => {
    const event: StripeEvent = {
      id: "evt_1",
      type: "checkout.session.completed",
      data: { object: { mode: "subscription", subscription: "sub_1", client_reference_id: userId } },
    };
    await handleStripeEvent(event, { getSubscription: async () => sub() });
    const u = findUserById(userId)!;
    expect(u).toMatchObject({
      stripeCustomerId: "cus_1",
      stripeSubscriptionId: "sub_1",
      subscriptionStatus: "active",
      subscriptionPlan: "host",
      subscriptionQuantity: 3,
    });
    expect(u.subscriptionPeriodEnd).toBe("2027-01-15T08:00:00.000Z");
  });

  it("subscription updates find the user by customer id and map the MTD price", async () => {
    await handleStripeEvent(
      { id: "e1", type: "checkout.session.completed", data: { object: { mode: "subscription", subscription: "sub_1", client_reference_id: userId } } },
      { getSubscription: async () => sub() },
    );
    const upgraded = sub({ metadata: {}, items: { data: [{ id: "si_1", quantity: 5, price: { id: "price_mtd" } }] } });
    await handleStripeEvent({ id: "e2", type: "customer.subscription.updated", data: { object: upgraded as never } });
    expect(findUserById(userId)).toMatchObject({ subscriptionPlan: "host_mtd", subscriptionQuantity: 5 });
  });

  it("marks a failed payment as past_due, and a cancellation as canceled", async () => {
    await handleStripeEvent({ id: "e3", type: "customer.subscription.updated", data: { object: sub({ status: "past_due" }) as never } });
    expect(findUserById(userId)!.subscriptionStatus).toBe("past_due");
    await handleStripeEvent({ id: "e4", type: "customer.subscription.deleted", data: { object: sub({ status: "active" }) as never } });
    expect(findUserById(userId)!.subscriptionStatus).toBe("canceled");
  });

  it("ignores events for unknown customers and unrelated event types", async () => {
    await handleStripeEvent({ id: "e5", type: "customer.subscription.updated", data: { object: sub({ metadata: {}, customer: "cus_zzz" }) as never } });
    await handleStripeEvent({ id: "e6", type: "invoice.paid", data: { object: {} } });
    expect(findUserById(userId)!.subscriptionStatus).toBeNull();
  });

  it("records each event id once", () => {
    expect(recordStripeEvent("evt_x", "t")).toBe(true);
    expect(recordStripeEvent("evt_x", "t")).toBe(false);
  });
});
