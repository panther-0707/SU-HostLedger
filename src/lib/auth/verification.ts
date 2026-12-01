import "server-only";
import { createAuthToken, findUserById } from "@/lib/data/repo";
import { sendEmail } from "@/lib/email/send";
import { verifyEmail } from "@/lib/email/templates";

/** Emails a fresh verification link. Used at signup and from the dashboard banner. */
export async function sendVerification(userId: string): Promise<boolean> {
  const user = findUserById(userId);
  if (!user || user.emailVerifiedAt) return false;
  const token = createAuthToken(userId, "verify");
  if (!token) return false;
  return (await sendEmail(verifyEmail(user.email, user.name, token))).ok;
}
