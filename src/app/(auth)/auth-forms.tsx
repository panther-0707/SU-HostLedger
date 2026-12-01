"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button, Field, FormMessage, Input } from "@/components/ui";
import { login, requestPasswordReset, resetPassword, signup, type AuthState, type ForgotState, type ResetState } from "./actions";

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
      <Link href="/forgot-password" className="-mt-2 text-sm font-semibold text-thistle underline-offset-2 hover:underline">
        Forgot your password?
      </Link>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <p className="text-center text-sm text-muted">
        New to LevyNudge?{" "}
        <Link href="/signup" className="font-semibold text-thistle underline-offset-2 hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function SignupForm({ defaultPromo }: { defaultPromo?: string }) {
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
      <Field label="Promo code (optional)" htmlFor="promo">
        <Input id="promo" name="promo" autoComplete="off" autoCapitalize="characters" defaultValue={state.fields?.promo ?? defaultPromo} />
      </Field>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Creating your account…" : "Create account"}
      </Button>
      <p className="-mt-2 text-center text-[0.8125rem] text-muted">
        By creating an account you agree to the{" "}
        <Link href="/terms" className="underline underline-offset-2">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline underline-offset-2">
          Privacy Policy
        </Link>
        .
      </p>
      <p className="text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-thistle underline-offset-2 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState<ForgotState, FormData>(requestPasswordReset, {});
  if (state.sent) {
    return (
      <FormMessage tone="success">
        If there&apos;s an account with that email, we&apos;ve sent a link to reset your password. It works for an hour. Check your spam folder if
        it doesn&apos;t arrive.
      </FormMessage>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-5">
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
      <p className="text-center text-sm text-muted">
        <Link href="/login" className="font-semibold text-thistle underline-offset-2 hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(resetPassword.bind(null, token), {});
  return (
    <form action={action} className="flex flex-col gap-5">
      {state.error && (
        <FormMessage tone="error">
          {state.error}{" "}
          <Link href="/forgot-password" className="font-semibold underline">
            Get a new link
          </Link>
        </FormMessage>
      )}
      <Field label="New password" htmlFor="password" hint="At least 8 characters.">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Saving…" : "Save new password"}
      </Button>
    </form>
  );
}
