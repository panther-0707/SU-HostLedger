"use server";

import { requireUser } from "@/lib/auth/session";
import { todayUK } from "@/lib/dates";
import { parseBookingEmail } from "@/lib/parse-email/ai";
import type { EmailParseResult } from "@/lib/parse-email/rules";

export async function readBookingEmail(text: string): Promise<EmailParseResult | { error: string }> {
  await requireUser();
  const trimmed = text.trim();
  if (trimmed.length < 20) return { error: "Paste the whole confirmation email, including the dates and price." };
  if (trimmed.length > 50_000) return { error: "That's too long for one email. Paste just the booking confirmation." };
  return parseBookingEmail(trimmed, todayUK());
}
