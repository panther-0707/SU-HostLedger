import { addDays, diffDays, formatDate, type ISODate } from "@/lib/dates";
import { findJurisdiction, JURISDICTIONS } from "@/lib/levy/jurisdictions";
import { periodsBetween } from "@/lib/levy/periods";
import type { Jurisdiction } from "@/lib/levy/types";
import { taxQuarters, taxYearOf, taxYearLabel, finalDeclarationDue } from "@/lib/mtd/mtd";

export type Severity = "overdue" | "soon" | "upcoming" | "info" | "done";

export type AlertKind =
  | "levy_return"
  | "levy_payment"
  | "levy_start"
  | "levy_charge_now"
  | "registration"
  | "licence"
  | "mtd_update"
  | "mtd_final";

export interface ComplianceAlert {
  id: string;
  kind: AlertKind;
  severity: Severity;
  date: ISODate | null;
  title: string;
  body: string;
  href: string;
  propertyIds: string[];
  jurisdictionId?: string;
}

export interface CalendarProperty {
  id: string;
  name: string;
  jurisdictionId: string;
  licenceNumber: string | null;
  licenceExpiry: ISODate | null;
  registrationNumber: string | null;
}

export interface CalendarInput {
  today: ISODate;
  properties: CalendarProperty[];
  /** "jurisdictionId|periodKey" for periods where every property's return is marked filed. */
  filedPeriods: Set<string>;
  /** "jurisdictionId|periodKey" for periods where every property's levy is marked paid. */
  paidPeriods: Set<string>;
  mtdMandatedFrom: ISODate | null;
}

const SOON_DAYS = 14;

export function severityFor(due: ISODate, today: ISODate, soonDays = SOON_DAYS): Severity {
  const d = diffDays(today, due);
  if (d < 0) return "overdue";
  if (d <= soonDays) return "soon";
  return "upcoming";
}

function dueText(due: ISODate, today: ISODate): string {
  const d = diffDays(today, due);
  if (d < 0) return `${-d} day${d === -1 ? "" : "s"} overdue`;
  if (d === 0) return "due today";
  return `due in ${d} day${d === 1 ? "" : "s"}`;
}

function names(props: CalendarProperty[]): string {
  if (props.length <= 2) return props.map((p) => p.name).join(" and ");
  return `${props[0].name} and ${props.length - 1} more`;
}

function levyAlerts(j: Jurisdiction, props: CalendarProperty[], input: CalendarInput): ComplianceAlert[] {
  const { today } = input;
  const out: ComplianceAlert[] = [];
  const ids = props.map((p) => p.id);
  if (!j.liveFrom) return out;

  if (j.liveFrom > today) {
    out.push({
      id: `start-${j.id}`,
      kind: "levy_start",
      severity: diffDays(today, j.liveFrom) <= 60 ? "soon" : "upcoming",
      date: j.liveFrom,
      title: `${j.name} levy starts ${formatDate(j.liveFrom, "long")}`,
      body: `${j.summary} Affects ${names(props)}.`,
      href: `/dashboard/rules#${j.id}`,
      propertyIds: ids,
      jurisdictionId: j.id,
    });
    if (j.bookingsMadeFrom && j.bookingsMadeFrom <= today) {
      out.push({
        id: `charge-${j.id}`,
        kind: "levy_charge_now",
        severity: "info",
        date: j.bookingsMadeFrom,
        title: `Charge the ${j.name} levy on new bookings now`,
        body: `Bookings made since ${formatDate(j.bookingsMadeFrom, "long")} for stays from ${formatDate(j.liveFrom, "long")} are already liable. Make sure your prices or booking platform add it.`,
        href: `/dashboard/rules#${j.id}`,
        propertyIds: ids,
        jurisdictionId: j.id,
      });
    }
  }

  // Returns for every period that has started, plus the current one.
  for (const p of periodsBetween(j, today)) {
    const key = `${j.id}|${p.key}`;
    const href = `/dashboard/returns/${j.id}/${p.key}`;
    if (p.submissionDue) {
      const filed = input.filedPeriods.has(key);
      const sev: Severity = filed ? "done" : p.end >= today ? "upcoming" : severityFor(p.submissionDue, today);
      out.push({
        id: `return-${key}`,
        kind: "levy_return",
        severity: sev,
        date: p.submissionDue,
        title: `${j.name} levy return for ${p.label}`,
        body: filed
          ? "Marked as submitted."
          : `Submit on ${j.filing.platform} between ${formatDate(addDays(p.end, 1))} and ${formatDate(p.submissionDue)} (${dueText(p.submissionDue, today)}).${p.deadlinesConfirmed ? "" : " Date assumed from the national platform timetable."}`,
        href,
        propertyIds: ids,
        jurisdictionId: j.id,
      });
    } else {
      out.push({
        id: `return-${key}`,
        kind: "levy_return",
        severity: input.filedPeriods.has(key) ? "done" : "info",
        date: p.end,
        title: `${j.name} levy: ${p.label} period ends`,
        body: `${j.filing.platform} hasn't published exact return dates yet. HostLedger has the figures ready when it does.`,
        href,
        propertyIds: ids,
        jurisdictionId: j.id,
      });
    }
    if (p.paymentDue) {
      const paid = input.paidPeriods.has(key);
      out.push({
        id: `payment-${key}`,
        kind: "levy_payment",
        severity: paid ? "done" : p.end >= today ? "upcoming" : severityFor(p.paymentDue, today),
        date: p.paymentDue,
        title: `Pay the ${j.name} levy for ${p.label}`,
        body: paid ? "Marked as paid." : `Payment ${dueText(p.paymentDue, today)}.`,
        href,
        propertyIds: ids,
        jurisdictionId: j.id,
      });
    }
  }
  return out;
}

function registrationAlerts(input: CalendarInput): ComplianceAlert[] {
  const out: ComplianceAlert[] = [];
  const groups = new Map<string, CalendarProperty[]>();
  for (const p of input.properties) {
    const j = findJurisdiction(p.jurisdictionId);
    if (!j?.registration || p.registrationNumber) continue;
    const key = j.registration.name;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  for (const [name, props] of groups) {
    const reg = findJurisdiction(props[0].jurisdictionId)!.registration!;
    out.push({
      id: `register-${name}`,
      kind: "registration",
      severity: reg.deadline ? severityFor(reg.deadline, input.today, 30) : "info",
      date: reg.deadline,
      title: `Register ${names(props)} on the ${name}`,
      body: `${reg.note}${reg.deadlineConfirmed ? "" : " The date is the government's expected launch, not a confirmed deadline."} Add the registration number to the property once you have it.`,
      href: `/dashboard/properties/${props[0].id}`,
      propertyIds: props.map((p) => p.id),
    });
  }
  return out;
}

function licenceAlerts(input: CalendarInput): ComplianceAlert[] {
  const out: ComplianceAlert[] = [];
  for (const p of input.properties) {
    const j = findJurisdiction(p.jurisdictionId);
    if (j?.nation !== "scotland") continue;
    if (!p.licenceNumber) {
      out.push({
        id: `licence-missing-${p.id}`,
        kind: "licence",
        severity: "info",
        date: null,
        title: `Add the short-term let licence for ${p.name}`,
        body: "Short-term lets in Scotland need a council licence. Add the number and expiry date so HostLedger can remind you before it runs out.",
        href: `/dashboard/properties/${p.id}`,
        propertyIds: [p.id],
      });
    } else if (p.licenceExpiry && diffDays(input.today, p.licenceExpiry) <= 120) {
      out.push({
        id: `licence-expiry-${p.id}`,
        kind: "licence",
        severity: severityFor(p.licenceExpiry, input.today, 90),
        date: p.licenceExpiry,
        title: `Renew the licence for ${p.name}`,
        body: `Licence ${p.licenceNumber} expires ${formatDate(p.licenceExpiry, "long")}. Councils can take months to process renewals, so apply early.`,
        href: `/dashboard/properties/${p.id}`,
        propertyIds: [p.id],
      });
    }
  }
  return out;
}

function mtdAlerts(input: CalendarInput): ComplianceAlert[] {
  if (!input.mtdMandatedFrom) return [];
  const out: ComplianceAlert[] = [];
  const firstYear = taxYearOf(input.mtdMandatedFrom);
  const current = taxYearOf(input.today);
  for (const year of [current, current + 1]) {
    if (year < firstYear) continue;
    for (const q of taxQuarters(year)) {
      const days = diffDays(input.today, q.updateDue);
      if (days < -30 || days > 150) continue;
      out.push({
        id: `mtd-${year}-q${q.index}`,
        kind: "mtd_update",
        severity: q.end >= input.today ? "upcoming" : severityFor(q.updateDue, input.today),
        date: q.updateDue,
        title: `MTD quarterly update, ${taxYearLabel(year)} Q${q.index}`,
        body: `Send HMRC your income and expenses for ${q.label} (${dueText(q.updateDue, input.today)}).`,
        href: "/dashboard/mtd",
        propertyIds: [],
      });
    }
  }
  const finalYear = current - 1;
  if (finalYear >= firstYear) {
    const due = finalDeclarationDue(finalYear);
    if (diffDays(input.today, due) >= -30) {
      out.push({
        id: `mtd-final-${finalYear}`,
        kind: "mtd_final",
        severity: severityFor(due, input.today, 30),
        date: due,
        title: `Tax return for ${taxYearLabel(finalYear)}`,
        body: "Finalise your year in your MTD software and submit your tax return.",
        href: "/dashboard/mtd",
        propertyIds: [],
      });
    }
  }
  return out;
}

const ORDER: Record<Severity, number> = { overdue: 0, soon: 1, upcoming: 2, info: 3, done: 4 };

export function buildCalendar(input: CalendarInput): ComplianceAlert[] {
  const byJurisdiction = new Map<string, CalendarProperty[]>();
  for (const p of input.properties) {
    byJurisdiction.set(p.jurisdictionId, [...(byJurisdiction.get(p.jurisdictionId) ?? []), p]);
  }
  const alerts: ComplianceAlert[] = [];
  for (const j of JURISDICTIONS) {
    const props = byJurisdiction.get(j.id);
    if (props && j.rule.kind !== "none") alerts.push(...levyAlerts(j, props, input));
  }
  alerts.push(...registrationAlerts(input), ...licenceAlerts(input), ...mtdAlerts(input));
  return alerts.sort(
    (a, b) => ORDER[a.severity] - ORDER[b.severity] || (a.date ?? "9999").localeCompare(b.date ?? "9999"),
  );
}

/** Alerts that need doing (not done, not purely informational). */
export function actionable(alerts: ComplianceAlert[]): ComplianceAlert[] {
  return alerts.filter((a) => a.severity === "overdue" || a.severity === "soon");
}
