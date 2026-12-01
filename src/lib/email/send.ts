import { getDb, newId } from "@/lib/db";

export interface Email {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
}

export type SendResult = { ok: true; via: "smtp" | "resend" | "outbox" } | { ok: false; error: string };

function fromAddress(): string {
  return process.env.EMAIL_FROM || "HostLedger <no-reply@localhost>";
}

/**
 * Sends an email. Picks the first provider that's configured:
 *   SMTP_URL        e.g. smtps://you%40gmail.com:app-password@smtp.gmail.com:465
 *   RESEND_API_KEY  needs a domain you've verified with Resend
 * With neither set, the email is saved to the email_outbox table (and printed in
 * development) so nothing is lost and you can see what would have been sent.
 */
export async function sendEmail(email: Email): Promise<SendResult> {
  try {
    if (process.env.SMTP_URL) {
      const nodemailer = await import("nodemailer");
      const transport = nodemailer.createTransport(process.env.SMTP_URL);
      await transport.sendMail({ from: fromAddress(), to: email.to, subject: email.subject, text: email.text, replyTo: email.replyTo });
      return { ok: true, via: "smtp" };
    }
    if (process.env.RESEND_API_KEY) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: fromAddress(), to: [email.to], subject: email.subject, text: email.text, reply_to: email.replyTo }),
      });
      if (!res.ok) {
        const error = `Resend returned ${res.status}: ${(await res.text()).slice(0, 200)}`;
        console.error(`Email to ${email.to} failed: ${error}`);
        return { ok: false, error };
      }
      return { ok: true, via: "resend" };
    }
    getDb()
      .prepare("INSERT INTO email_outbox (id, to_email, subject, body) VALUES (?, ?, ?, ?)")
      .run(newId(), email.to, email.subject, email.text);
    if (process.env.NODE_ENV !== "production") console.log(`\n[email to ${email.to}] ${email.subject}\n${email.text}\n`);
    return { ok: true, via: "outbox" };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    console.error(`Email to ${email.to} failed: ${error}`); // shows up in journalctl
    return { ok: false, error };
  }
}
