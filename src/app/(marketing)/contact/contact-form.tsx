"use client";

import { useActionState } from "react";
import { Button, Field, FormMessage, Input, Textarea } from "@/components/ui";
import { sendContact, type ContactState } from "./actions";

export function ContactForm() {
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContact, {});
  if (state.sent) return <FormMessage tone="success">Thanks, your message is in. We&apos;ll reply by email.</FormMessage>;
  return (
    <form action={action} className="flex flex-col gap-5">
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      <Field label="Your name" htmlFor="c-name">
        <Input id="c-name" name="name" autoComplete="name" required />
      </Field>
      <Field label="Your email" htmlFor="c-email" hint="So we can reply. We won't use it for anything else.">
        <Input id="c-email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Message" htmlFor="c-message">
        <Textarea id="c-message" name="message" rows={6} required minLength={10} maxLength={5000} />
      </Field>
      <div aria-hidden className="absolute -left-[9999px]">
        <label>
          Leave this empty
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Sending…" : "Send message"}
        </Button>
      </div>
    </form>
  );
}
