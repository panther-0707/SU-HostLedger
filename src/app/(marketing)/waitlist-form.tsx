"use client";

import { useActionState } from "react";
import { Button, FormMessage, Input } from "@/components/ui";
import { joinWaitlist, type LeadState } from "./actions";

export function WaitlistForm() {
  const [state, action, pending] = useActionState<LeadState, FormData>(joinWaitlist, {});
  if (state.ok) return <FormMessage tone="success">{state.ok}</FormMessage>;
  return (
    <form action={action} className="flex flex-col gap-3">
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      <div className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="wl-email" className="sr-only">
          Email
        </label>
        <Input id="wl-email" name="email" type="email" required placeholder="you@example.com" className="sm:flex-[2]" autoComplete="email" />
        <label htmlFor="wl-area" className="sr-only">
          Town or council area
        </label>
        <Input id="wl-area" name="area" placeholder="Town or council area" className="sm:flex-[1.4]" />
        <Button type="submit" disabled={pending}>
          {pending ? "Adding…" : "Keep me posted"}
        </Button>
      </div>
      <input type="text" name="company" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
    </form>
  );
}
