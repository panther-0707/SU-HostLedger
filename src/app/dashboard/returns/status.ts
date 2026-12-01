import { severityFor } from "@/lib/compliance/calendar";
import type { PeriodGroup } from "@/lib/services";
import { SEVERITY_LABEL, type Tone } from "@/components/ui";

export function groupStatus(g: PeriodGroup, today: string): { tone: Tone; label: string } {
  if (g.allPaid) return { tone: "done", label: "Submitted and paid" };
  if (g.allFiled) {
    const sev = g.period.paymentDue ? severityFor(g.period.paymentDue, today) : "info";
    return { tone: sev === "upcoming" ? "info" : sev, label: sev === "overdue" ? "Payment overdue" : "Submitted, not paid" };
  }
  if (g.isOpen) return { tone: "neutral", label: "Quarter in progress" };
  if (!g.period.submissionDue) return { tone: "info", label: "Ready, date not set yet" };
  const sev = severityFor(g.period.submissionDue, today);
  return { tone: sev, label: sev === "upcoming" ? "Ready to submit" : SEVERITY_LABEL[sev] };
}
