/**
 * Emails hosts about upcoming and overdue deadlines. Run once a day:
 *
 *   npm run reminders
 *
 * On the server a systemd timer does this (see deploy/).
 */
import { runReminders } from "../src/lib/reminders/run";

runReminders().then((s) => {
  console.log(`Reminders: ${s.emailsSent} emails (${s.remindersSent} reminders) to ${s.users} eligible hosts, ${s.failures} failed.`);
  if (s.failures) process.exitCode = 1;
});
