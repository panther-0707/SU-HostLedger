"use server";

import { z } from "zod";
import { addLead } from "@/lib/data/repo";

export interface LeadState {
  error?: string;
  ok?: string;
}

const schema = z.object({
  email: z.email("Enter a valid email address.").max(200),
  area: z.string().trim().max(80),
});

export async function joinWaitlist(_prev: LeadState, formData: FormData): Promise<LeadState> {
  // Honeypot field: real people never fill it in.
  if (String(formData.get("company") ?? "")) return { ok: "Thanks, you're on the list." };
  const parsed = schema.safeParse({ email: formData.get("email") ?? "", area: formData.get("area") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const res = addLead(parsed.data.email, parsed.data.area || null);
  return {
    ok:
      res === "added"
        ? "Thanks, you're on the list. We'll email you when there's news for your area."
        : "You're already on the list. We'll be in touch.",
  };
}
