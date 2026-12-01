import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { accessFor } from "@/lib/billing/access";
import { PLANS, SELLABLE_PLANS, monthlyPence } from "@/lib/billing/plans";
import { billingEnabled } from "@/lib/billing/stripe";
import { listProperties } from "@/lib/data/repo";
import { formatDate, todayUK } from "@/lib/dates";
import { formatGBP } from "@/lib/money";
import { Badge, Button, FormMessage, PageHeader, Panel } from "@/components/ui";
import { CheckoutButton } from "./checkout-form";
import { PromoForm } from "./promo-form";
import { openPortal } from "./actions";

export const metadata: Metadata = { title: "Billing" };

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ checkout?: string }> }) {
  const user = await requireUser();
  const { checkout } = await searchParams;
  const today = todayUK();
  const access = accessFor(user, today);
  const count = Math.max(1, listProperties(user.id).length);
  const enabled = billingEnabled();
  const paying = access.state === "active" || access.state === "past_due";

  return (
    <>
      <PageHeader title="Billing" description="Pay per property. Cancel any time from the billing portal." />
      <div className="flex max-w-3xl flex-col gap-6">
        {checkout === "success" && (
          <FormMessage tone="success">Thanks! Your subscription is being set up. If the status below hasn&apos;t changed, refresh in a few seconds.</FormMessage>
        )}
        {checkout === "cancelled" && <FormMessage tone="info">Checkout cancelled. Nothing was charged.</FormMessage>}
        {checkout === "error" && <FormMessage tone="error">Couldn&apos;t open the billing portal. Try again in a moment.</FormMessage>}
        {!enabled && <FormMessage tone="info">Payments aren&apos;t switched on yet, so your account stays on the free trial.</FormMessage>}

        <Panel className="p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold">Your plan</h2>
            {access.state === "trial" && <Badge tone="info">Free trial</Badge>}
            {access.state === "active" && <Badge tone="done">Active</Badge>}
            {access.state === "past_due" && <Badge tone="overdue">Payment failed</Badge>}
            {access.state === "expired" && <Badge tone="overdue">Trial ended</Badge>}
          </div>
          <p className="mt-3 text-ink-soft">
            {access.state === "trial" &&
              `Every feature is on until ${formatDate(access.trialEndsOn, "long")} (${access.trialDaysLeft} day${access.trialDaysLeft === 1 ? "" : "s"} left). No card needed.`}
            {access.state === "expired" &&
              `Your trial ended on ${formatDate(access.trialEndsOn, "long")}. You can still view, download and file everything. Choose a plan to add new properties, bookings and expenses.`}
            {paying && access.plan && (
              <>
                {PLANS[access.plan].name} for {user.subscriptionQuantity ?? count} propert{(user.subscriptionQuantity ?? count) === 1 ? "y" : "ies"}, {formatGBP(monthlyPence(access.plan, user.subscriptionQuantity ?? count))} a month
                plus VAT.
                {user.subscriptionPeriodEnd && ` Current period ends ${formatDate(user.subscriptionPeriodEnd.slice(0, 10), "long")}.`}
              </>
            )}
          </p>
          {access.state === "past_due" && (
            <p className="mt-3 text-sm text-postbox">Your last payment failed. Update your card in the billing portal and we&apos;ll retry. Nothing is switched off meanwhile.</p>
          )}
          {paying && user.stripeCustomerId && (
            <form action={openPortal} className="mt-5">
              <Button type="submit" variant="secondary">
                Manage billing
              </Button>
            </form>
          )}
        </Panel>

        {!paying && !user.promoCode && (
          <Panel className="p-6">
            <PromoForm />
          </Panel>
        )}

        {!paying && (
          <div className="grid gap-5">
            {SELLABLE_PLANS.map((id) => (
              <Panel key={id} className="flex flex-col p-6">
                <h2 className="text-xl font-bold">{PLANS[id].name}</h2>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-display text-4xl font-bold">{formatGBP(PLANS[id].pricePence)}</span>
                  <span className="text-sm text-muted">per property a month + VAT</span>
                </div>
                <p className="mt-3 flex-1 text-ink-soft">{PLANS[id].blurb}</p>
                <p className="mt-3 text-sm text-muted">
                  For your {count} propert{count === 1 ? "y" : "ies"}: {formatGBP(monthlyPence(id, count))} a month.
                </p>
                <div className="mt-5">{enabled ? <CheckoutButton plan={id} label={`Choose ${PLANS[id].name}`} primary={id === "host"} /> : null}</div>
              </Panel>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
