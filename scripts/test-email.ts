/**
 * Sends a test email using the server's email settings and says whether it worked.
 *
 *   ./deploy/run.sh email:test you@gmail.com
 */
import { sendEmail } from "../src/lib/email/send";

const to = process.argv[2];
if (!to) {
  console.error("Usage: npm run email:test -- you@example.com");
  process.exit(1);
}
const via = process.env.SMTP_URL ? "SMTP" : process.env.RESEND_API_KEY ? "Resend" : "nothing (saved to outbox only)";
console.log(`Sending via ${via}...`);
sendEmail({ to, subject: "HostLedger test email", text: "If you can read this, HostLedger can send email." }).then((r) => {
  console.log(r.ok ? `OK (${r.via}). Check the inbox and spam folder of ${to}.` : `FAILED: ${r.error}`);
  process.exitCode = r.ok ? 0 : 1;
});
