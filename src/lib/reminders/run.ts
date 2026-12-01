import { getDb } from "@/lib/db";
import { diffDays, todayUK, type ISODate } from "@/lib/dates";
import { listUsers } from "@/lib/data/repo";
import { complianceCalendar } from "@/lib/services";
import { sendEmail, type Email } from "@/lib/email/send";
import { reminderEmail } from "@/lib/email/templates";
import { selectReminders } from "./select";

export interface RunSummary {
  users: number;
  emailsSent: number;
  remindersSent: number;
  failures: number;
}

function when(date: ISODate, today: ISODate): string {
  const d = diffDays(today, date);
  if (d < 0) return `${-d} day${d === -1 ? "" : "s"} overdue`;
  if (d === 0) return "due today";
  return `due in ${d} day${d === 1 ? "" : "s"}`;
}

/** Sends one digest email per host with anything newly due. Safe to run more than once a day. */
export async function runReminders(
  today: ISODate = todayUK(),
  send: (e: Email) => Promise<{ ok: boolean }> = sendEmail,
): Promise<RunSummary> {
  const db = getDb();
  const summary: RunSummary = { users: 0, emailsSent: 0, remindersSent: 0, failures: 0 };
  for (const user of listUsers()) {
    if (!user.remindersEnabled || !user.emailVerifiedAt) continue; // only confirmed addresses
    summary.users++;
    const sent = new Set(
      db.prepare("SELECT reminder_key FROM reminders_sent WHERE user_id = ?").all(user.id).map((r) => String(r.reminder_key)),
    );
    const due = selectReminders(complianceCalendar(user.id, today), today, sent);
    if (!due.length) continue;
    const lines = due.map((r) => ({ title: r.alert.title, when: when(r.alert.date!, today), body: r.alert.body, href: r.alert.href }));
    const res = await send(reminderEmail(user.email, user.name.split(" ")[0], lines));
    if (!res.ok) {
      summary.failures++;
      continue; // not recorded, so tomorrow's run tries again
    }
    db.transaction(() => {
      const ins = db.prepare("INSERT OR IGNORE INTO reminders_sent (user_id, reminder_key, sent_on) VALUES (?, ?, ?)");
      for (const r of due) ins.run(user.id, r.key, today);
    })();
    summary.emailsSent++;
    summary.remindersSent += due.length;
  }
  return summary;
}
