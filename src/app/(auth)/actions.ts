"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import {
  consumeAuthToken,
  createAuthToken,
  checkPromoCode,
  createUser,
  deleteSessionsForUser,
  findUserByEmail,
  markEmailVerified,
  peekAuthToken,
  redeemPromoCode,
  updateUserPassword,
} from "@/lib/data/repo";
import { sendEmail } from "@/lib/email/send";
import { resetEmail } from "@/lib/email/templates";
import { sendVerification } from "@/lib/auth/verification";
import { todayUK } from "@/lib/dates";
import { endSession, hashPassword, startSession, verifyPassword } from "@/lib/auth/session";

export interface AuthState {
  error?: string;
  fields?: { email?: string; name?: string; promo?: string };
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
  const promo = String(formData.get("promo") ?? "").trim().slice(0, 60);
  const fields = { email: String(formData.get("email") ?? ""), name: String(formData.get("name") ?? ""), promo };
  if (!parsed.success) return { error: parsed.error.issues[0].message, fields };
  if (promo) {
    const checked = checkPromoCode(promo, todayUK());
    if (!checked.ok) return { error: checked.error, fields };
  }
  if (findUserByEmail(parsed.data.email)) {
    return { error: "There's already an account with that email. Sign in instead.", fields };
  }
  const user = createUser({
    email: parsed.data.email,
    name: parsed.data.name,
    passwordHash: await hashPassword(parsed.data.password),
  });
  if (promo) redeemPromoCode(user.id, promo, todayUK()); // if the code ran out in the last second, they simply get the standard trial
  await sendVerification(user.id);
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

export interface ForgotState {
  sent?: boolean;
  error?: string;
}

/** Always answers the same way, so nobody can use this form to find out who has an account. */
export async function requestPasswordReset(_prev: ForgotState, formData: FormData): Promise<ForgotState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!z.email().safeParse(email).success) return { error: "Enter the email address you signed up with." };
  const user = findUserByEmail(email);
  if (user) {
    const token = createAuthToken(user.id, "reset");
    if (token) await sendEmail(resetEmail(user.email, user.name, token));
  }
  return { sent: true };
}

export interface ResetState {
  error?: string;
}

export async function resetPassword(token: string, _prev: ResetState, formData: FormData): Promise<ResetState> {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: "Use at least 8 characters for your new password." };
  if (password.length > 200) return { error: "That password is too long." };
  if (!peekAuthToken(token, "reset")) return { error: "This reset link has expired or already been used. Ask for a new one." };
  const userId = consumeAuthToken(token, "reset");
  if (!userId) return { error: "This reset link has expired or already been used. Ask for a new one." };
  updateUserPassword(userId, await hashPassword(password));
  deleteSessionsForUser(userId); // signs out anyone who had the old password
  markEmailVerified(userId); // they just proved they own the inbox
  await startSession(userId);
  redirect("/dashboard?reset=1");
}
