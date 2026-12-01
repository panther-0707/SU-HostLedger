"use client";

import { useActionState } from "react";
import { Button, Checkbox, Field, FormMessage, Input } from "@/components/ui";
import { changePassword, deleteAccount, saveProfile, saveReminders, type SettingsState } from "./actions";

function Message({ state }: { state: SettingsState }) {
  if (state.error) return <FormMessage tone="error">{state.error}</FormMessage>;
  if (state.ok) return <FormMessage tone="success">{state.ok}</FormMessage>;
  return null;
}

export function ProfileForm({ name, otherIncome }: { name: string; otherIncome: string }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveProfile, {});
  return (
    <form action={action} className="flex flex-col gap-5">
      <Message state={state} />
      <Field label="Your name" htmlFor="name">
        <Input id="name" name="name" defaultValue={name} required autoComplete="name" />
      </Field>
      <Field
        label="Other yearly self-employed or property income (£)"
        htmlFor="otherIncome"
        hint="Income HostLedger doesn't see, like a long-term let or freelance work. It counts towards the Making Tax Digital threshold."
      >
        <Input id="otherIncome" name="otherIncome" inputMode="decimal" defaultValue={otherIncome} placeholder="0" />
      </Field>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<SettingsState, FormData>(changePassword, {});
  return (
    <form action={action} className="flex flex-col gap-5">
      <Message state={state} />
      <Field label="Current password" htmlFor="current">
        <Input id="current" name="current" type="password" autoComplete="current-password" required />
      </Field>
      <Field label="New password" htmlFor="next" hint="At least 8 characters.">
        <Input id="next" name="next" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Changing…" : "Change password"}
        </Button>
      </div>
    </form>
  );
}

export function DeleteAccountForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(deleteAccount, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <Message state={state} />
      <Field label={`Type ${email} to confirm`} htmlFor="confirm">
        <Input id="confirm" name="confirm" autoComplete="off" required />
      </Field>
      <div>
        <Button type="submit" variant="danger" disabled={pending}>
          {pending ? "Deleting…" : "Delete my account and data"}
        </Button>
      </div>
    </form>
  );
}

export function RemindersForm({ enabled, verified }: { enabled: boolean; verified: boolean }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveReminders, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <Message state={state} />
      <Checkbox
        name="reminders"
        label="Email me before deadlines"
        hint={
          verified
            ? "A heads-up 14, 7 and 1 days before returns, payments, registers and licences are due, and again if one is overdue."
            : "Confirm your email first. Reminders only go to confirmed addresses."
        }
        defaultChecked={enabled}
      />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
