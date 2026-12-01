"use client";

import { useActionState } from "react";
import { Button, FormMessage } from "@/components/ui";
import { startCheckout, type BillingState } from "./actions";

export function CheckoutButton({ plan, label, primary }: { plan: string; label: string; primary?: boolean }) {
  const [state, action, pending] = useActionState<BillingState, FormData>(startCheckout, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      <input type="hidden" name="plan" value={plan} />
      <Button type="submit" variant={primary ? "primary" : "secondary"} disabled={pending}>
        {pending ? "Opening checkout…" : label}
      </Button>
    </form>
  );
}
