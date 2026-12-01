import { diffDays, type ISODate } from "@/lib/dates";
import type { ComplianceAlert } from "@/lib/compliance/calendar";

export type Stage = "14" | "7" | "1" | "overdue";

/** Which reminder an alert is due today: 14, 7 or 1 days out, or overdue. Null means nothing to send yet. */
export function stageFor(date: ISODate, today: ISODate): Stage | null {
  const d = diffDays(today, date);
  if (d < 0) return "overdue";
  if (d <= 1) return "1";
  if (d <= 7) return "7";
  if (d <= 14) return "14";
  return null;
}

export interface Reminder {
  key: string;
  alert: ComplianceAlert;
  stage: Stage;
}

/**
 * Picks the alerts worth emailing about today. Each (alert, stage) is sent once:
 * `alreadySent` holds keys from earlier runs. Alerts the host has already dealt
 * with never reach here because the calendar drops them.
 */
export function selectReminders(alerts: ComplianceAlert[], today: ISODate, alreadySent: Set<string>): Reminder[] {
  const out: Reminder[] = [];
  for (const alert of alerts) {
    if (!alert.date || alert.severity === "done" || alert.severity === "info") continue;
    const stage = stageFor(alert.date, today);
    if (!stage) continue;
    // Include the due date so next quarter's return gets its own reminders.
    const key = `${alert.id}|${alert.date}|${stage}`;
    if (alreadySent.has(key)) continue;
    out.push({ key, alert, stage });
  }
  return out;
}
