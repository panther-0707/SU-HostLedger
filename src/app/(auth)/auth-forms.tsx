"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button, Field, FormMessage, Input } from "@/components/ui";
import { login, signup, type AuthState } from "./actions";

export function LoginForm({ next, demo }: { next?: string; demo: boolean }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(login, {});
  return (
    <form action={action} className="flex flex-col gap-5">
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      {demo && !state.error && (
        <FormMessage tone="info">
          Want to look around first? Sign in with <strong>demo@hostledger.app</strong> and password{" "}
          <strong>demo-host-2027</strong>.
        </FormMessage>
      )}
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.fields?.email} />
      </Field>
      <Field label="Password" htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <p className="text-center text-sm text-muted">
        New to HostLedger?{" "}
        <Link href="/signup" className="font-semibold text-thistle underline-offset-2 hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function SignupForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(signup, {});
  return (
    <form action={action} className="flex flex-col gap-5">
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      <Field label="Your name" htmlFor="name">
        <Input id="name" name="name" autoComplete="name" required defaultValue={state.fields?.name} />
      </Field>
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.fields?.email} />
      </Field>
      <Field label="Password" htmlFor="password" hint="At least 8 characters.">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Creating your account…" : "Create account"}
      </Button>
      <p className="text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-thistle underline-offset-2 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
