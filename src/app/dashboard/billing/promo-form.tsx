"use client";

import { useActionState } from "react";
import { Button, FormMessage, Input } from "@/components/ui";
import { redeemPromo, type BillingState } from "./actions";

export function PromoForm() {
  const [state, action, pending] = useActionState<BillingState, FormData>(redeemPromo, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <label htmlFor="promo" className="text-sm font-semibold">
        Have a promo code?
      </label>
      <div className="flex flex-wrap gap-3">
        <Input id="promo" name="promo" autoComplete="off" autoCapitalize="characters" className="max-w-56" />
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Checking…" : "Apply code"}
        </Button>
      </div>
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      {state.message && <FormMessage tone="success">{state.message}</FormMessage>}
    </form>
  );
}
