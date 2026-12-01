"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createUser, findUserByEmail } from "@/lib/data/repo";
import { endSession, hashPassword, startSession, verifyPassword } from "@/lib/auth/session";

export interface AuthState {
  error?: string;
  fields?: { email?: string; name?: string };
}

const signupSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80),
  email: z.email("Enter a valid email address.").max(200),
  password: z.string().min(8, "Use at least 8 characters for your password.").max(200),
});

/** Only allow redirects back into the app, never to another site. */
function safeNext(next: FormDataEntryValue | null): string {
  const s = typeof next === "string" ? next : "";
  return s.startsWith("/dashboard") && !s.startsWith("//") ? s : "/dashboard";
}

export async function signup(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = signupSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  const fields = { email: String(formData.get("email") ?? ""), name: String(formData.get("name") ?? "") };
  if (!parsed.success) return { error: parsed.error.issues[0].message, fields };
  if (findUserByEmail(parsed.data.email)) {
    return { error: "There's already an account with that email. Sign in instead.", fields };
  }
  const user = createUser({
    email: parsed.data.email,
    name: parsed.data.name,
    passwordHash: await hashPassword(parsed.data.password),
  });
  await startSession(user.id);
  redirect("/dashboard/properties/new?welcome=1");
}

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const user = email ? findUserByEmail(email) : null;
  // Always run a hash comparison so response time doesn't reveal whether the email exists.
  const ok = await verifyPassword(password, user?.passwordHash ?? "$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali");
  if (!user || !ok) return { error: "That email and password don't match an account.", fields: { email } };
  await startSession(user.id);
  redirect(safeNext(formData.get("next")));
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/");
}
