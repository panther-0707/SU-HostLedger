import { getCurrentUser } from "@/lib/auth/session";
import { addDays, todayUK } from "@/lib/dates";
import { complianceCalendar } from "@/lib/services";

function esc(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

/** Lines over 75 octets must be folded (RFC 5545). */
function fold(line: string): string {
  const out: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    out.push(rest.slice(0, 74));
    rest = ` ${rest.slice(74)}`;
  }
  out.push(rest);
  return out.join("\r\n");
}

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in to download your calendar.", { status: 401 });
  const origin = new URL(req.url).origin;
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const alerts = complianceCalendar(user.id, todayUK()).filter((a) => a.date && a.severity !== "done");

  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//HostLedger//Deadlines//EN", "CALSCALE:GREGORIAN", "X-WR-CALNAME:HostLedger deadlines"];
  for (const a of alerts) {
    const d = a.date!.replace(/-/g, "");
    const next = addDays(a.date!, 1).replace(/-/g, "");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${a.id.replace(/[^a-zA-Z0-9-]/g, "-")}-${user.id}@hostledger`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${d}`,
      `DTEND;VALUE=DATE:${next}`,
      fold(`SUMMARY:${esc(a.title)}`),
      fold(`DESCRIPTION:${esc(`${a.body}\n${origin}${a.href}`)}`),
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "TRIGGER:-P7D",
      fold(`DESCRIPTION:${esc(a.title)}`),
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return new Response(lines.join("\r\n") + "\r\n", {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'attachment; filename="hostledger-deadlines.ics"',
      "cache-control": "private, no-store",
    },
  });
}
