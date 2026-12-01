import { appUrl } from "@/lib/site";
import type { Email } from "./send";

const SIGN_OFF = "\n\nThe HostLedger team";

export function verifyEmail(to: string, name: string, token: string): Email {
  return {
    to,
    subject: "Confirm your HostLedger email",
    text: `Hi ${name},\n\nConfirm your email address so we can send you deadline reminders and password resets:\n\n${appUrl()}/verify-email/${token}\n\nThe link works for 3 days. If you didn't create a HostLedger account, ignore this email.${SIGN_OFF}`,
  };
}

export function resetEmail(to: string, name: string, token: string): Email {
  return {
    to,
    subject: "Reset your HostLedger password",
    text: `Hi ${name},\n\nUse this link to choose a new password:\n\n${appUrl()}/reset-password/${token}\n\nThe link works for 1 hour and can be used once. If you didn't ask for this, ignore this email and your password stays the same.${SIGN_OFF}`,
  };
}

export interface ReminderLine {
  title: string;
  when: string;
  body: string;
  href: string;
}

export function reminderEmail(to: string, name: string, lines: ReminderLine[]): Email {
  const list = lines.map((l) => `• ${l.title} (${l.when})\n  ${l.body}\n  ${appUrl()}${l.href}`).join("\n\n");
  return {
    to,
    subject: lines.length === 1 ? `HostLedger: ${lines[0].title}` : `HostLedger: ${lines.length} deadlines need attention`,
    text: `Hi ${name},\n\n${list}\n\nTurn these emails off any time in Settings: ${appUrl()}/dashboard/settings${SIGN_OFF}`,
  };
}
