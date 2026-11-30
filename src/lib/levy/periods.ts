import { addDays, endOfMonth, maxDate, type ISODate } from "@/lib/dates";
import type { Jurisdiction } from "./types";

export interface ReturnPeriod {
  /** e.g. "2026-Q3" */
  key: string;
  label: string;
  start: ISODate;
  end: ISODate;
  /** Last day to submit the return (null when the authority hasn't published it). */
  submissionDue: ISODate | null;
  /** Last day to pay (null when unknown). */
  paymentDue: ISODate | null;
  deadlinesConfirmed: boolean;
}

const QUARTER_NAMES = ["Jan–Mar", "Apr–Jun", "Jul–Sep", "Oct–Dec"];

export function calendarQuarter(iso: ISODate): { key: string; start: ISODate; end: ISODate; q: number; year: number } {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const q = Math.floor((month - 1) / 3) + 1;
  const startMonth = (q - 1) * 3 + 1;
  const start = `${year}-${String(startMonth).padStart(2, "0")}-01`;
  const end = endOfMonth(`${year}-${String(startMonth + 2).padStart(2, "0")}-01`);
  return { key: `${year}-Q${q}`, start, end, q, year };
}

function deadlinesFor(j: Jurisdiction, quarterEnd: ISODate): Pick<ReturnPeriod, "submissionDue" | "paymentDue"> {
  const f = j.filing;
  let submissionDue: ISODate | null = null;
  let paymentDue: ISODate | null = null;
  if (f.submissionDayOfFollowingMonth) {
    const nextMonthStart = addDays(quarterEnd, 1);
    const last = endOfMonth(nextMonthStart);
    const day = Math.min(f.submissionDayOfFollowingMonth, Number(last.slice(8, 10)));
    submissionDue = `${nextMonthStart.slice(0, 7)}-${String(day).padStart(2, "0")}`;
  }
  if (f.paymentDaysAfterQuarterEnd) {
    paymentDue = addDays(quarterEnd, f.paymentDaysAfterQuarterEnd);
  }
  return { submissionDue, paymentDue };
}

/** The return period that contains a given date. */
export function periodFor(j: Jurisdiction, iso: ISODate): ReturnPeriod {
  const q = calendarQuarter(iso);
  const start = j.liveFrom ? maxDate(q.start, j.liveFrom) : q.start;
  return {
    key: q.key,
    label: `${QUARTER_NAMES[q.q - 1]} ${q.year}`,
    start,
    end: q.end,
    ...deadlinesFor(j, q.end),
    deadlinesConfirmed: j.filing.deadlinesConfirmed,
  };
}

export function periodByKey(j: Jurisdiction, key: string): ReturnPeriod | null {
  const m = key.match(/^(\d{4})-Q([1-4])$/);
  if (!m) return null;
  const month = (Number(m[2]) - 1) * 3 + 1;
  const p = periodFor(j, `${m[1]}-${String(month).padStart(2, "0")}-01`);
  if (j.liveFrom && p.end < j.liveFrom) return null;
  return p;
}

/**
 * Every return period from the scheme start up to and including the
 * period that contains `until`.
 */
export function periodsBetween(j: Jurisdiction, until: ISODate): ReturnPeriod[] {
  if (!j.liveFrom || j.rule.kind === "none") return [];
  const out: ReturnPeriod[] = [];
  let cursor = j.liveFrom;
  while (cursor <= until) {
    const p = periodFor(j, cursor);
    out.push(p);
    cursor = addDays(p.end, 1);
  }
  return out;
}
