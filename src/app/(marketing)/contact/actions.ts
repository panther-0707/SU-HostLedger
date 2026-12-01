"use server";

import { z } from "zod";
import { addContactMessage } from "@/lib/data/repo";
import { sendEmail } from "@/lib/email/send";

export interface ContactState {
  sent?: boolean;
  error?: string;
}

const schema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(100),
  email: z.email("Enter a valid email address.").max(200),
  message: z.string().trim().min(10, "Write a few words so we know how to help.").max(5000, "That's too long. Keep it under 5,000 characters."),
});

/**
 * Public contact form. Messages are saved in the database and, if OWNER_EMAIL is set,
 * forwarded there. The owner's address never appears on the site.
 */
export async function sendContact(_prev: ContactState, formData: FormData): Promise<ContactState> {
  // Hidden field that real people leave empty and simple bots fill in.
  if (String(formData.get("website") ?? "") !== "") return { sent: true };
  const parsed = schema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    message: formData.get("message"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (addContactMessage(parsed.data) === "limited") return { error: "Too many messages just now. Try again in an hour." };
  const owner = process.env.OWNER_EMAIL;
  if (owner) {
    await sendEmail({
      to: owner,
      replyTo: parsed.data.email,
      subject: `HostLedger contact: ${parsed.data.name}`,
      text: `From: ${parsed.data.name} <${parsed.data.email}>\n\n${parsed.data.message}`,
    });
  }
  return { sent: true };
}
