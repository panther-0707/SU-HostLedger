"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { endSession, hashPassword, requireUser, startSession, verifyPassword } from "@/lib/auth/session";
import { parseMoney } from "@/lib/money";
import { sendVerification } from "@/lib/auth/verification";
import {
  deleteSessionsForUser,
  deleteUser,
  findUserByEmail,
  updateUserPassword,
  setRemindersEnabled,
  updateUserProfile,
} from "@/lib/data/repo";

export interface SettingsState {
  error?: string;
  ok?: string;
}

export async function saveProfile(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const user = await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Enter your name." };
  if (name.length > 80) return { error: "That name is too long." };
  const raw = String(formData.get("otherIncome") ?? "").trim();
  const other = raw ? parseMoney(raw) : 0;
  if (other === null || other < 0) return { error: "Enter other income as an amount, like 12000." };
  updateUserProfile(user.id, { name, otherIncomePence: other });
  revalidatePath("/dashboard", "layout");
  return { ok: "Saved." };
}

const passwordSchema = z.object({
  current: z.string().min(1, "Enter your current password."),
  next: z.string().min(8, "Use at least 8 characters for your new password.").max(200),
});

export async function changePassword(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const user = await requireUser();
  const parsed = passwordSchema.safeParse({ current: formData.get("current") ?? "", next: formData.get("next") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const full = findUserByEmail(user.email);
  if (!full || !(await verifyPassword(parsed.data.current, full.passwordHash))) {
    return { error: "Your current password isn't right." };
  }
  updateUserPassword(user.id, await hashPassword(parsed.data.next));
  // Sign out everywhere else, then keep this browser signed in.
  deleteSessionsForUser(user.id);
  await startSession(user.id);
  return { ok: "Password changed. Other devices have been signed out." };
}

export async function deleteAccount(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const user = await requireUser();
  if (String(formData.get("confirm") ?? "").trim().toLowerCase() !== user.email.toLowerCase()) {
    return { error: "Type your email address exactly to confirm." };
  }
  await endSession();
  deleteUser(user.id);
  redirect("/?deleted=1");
}

export async function saveReminders(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const user = await requireUser();
  setRemindersEnabled(user.id, formData.get("reminders") === "on");
  revalidatePath("/dashboard/settings");
  return { ok: "Saved." };
}

export async function resendVerification(): Promise<void> {
  const user = await requireUser();
  await sendVerification(user.id);
  redirect("/dashboard?resent=1");
}
