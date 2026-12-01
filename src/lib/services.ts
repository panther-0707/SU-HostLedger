/**
 * Business logic that combines stored data with the pure rule engines.
 */
import { addDays, type ISODate } from "@/lib/dates";
import type { Pence } from "@/lib/money";
import { buildCalendar, type ComplianceAlert } from "@/lib/compliance/calendar";
import { calculateLevy } from "@/lib/levy/engine";
import { findJurisdiction, getJurisdiction } from "@/lib/levy/jurisdictions";
import { periodByKey, periodsBetween, type ReturnPeriod } from "@/lib/levy/periods";
import { buildReturn, type LevyReturn } from "@/lib/levy/returns";
import type { LevyResult } from "@/lib/levy/types";
import { mtdStatus, summariseTaxYear, taxYearBounds, taxYearOf, type MtdStatus, type QuarterSummary } from "@/lib/mtd/mtd";
import {
  listBookings,
  listExpenses,
  listFilings,
  listProperties,
  findUserById,
  type Booking,
  type Filing,
  type Property,
} from "@/lib/data/repo";

export function levyFor(booking: Booking, property: Property): LevyResult | null {
  try {
    return calculateLevy(booking, property);
  } catch {
    return null;
  }
}

/* ---------- returns ---------- */

export interface PropertyReturn {
  property: Property;
  levyReturn: LevyReturn;
  filing: Filing | null;
}

export interface PeriodGroup {
  jurisdictionId: string;
  period: ReturnPeriod;
  returns: PropertyReturn[];
  levyDuePence: Pence;
  payablePence: Pence;
  allFiled: boolean;
  allPaid: boolean;
  isOpen: boolean; // period hasn't ended yet
}

function filingKey(propertyId: string, jurisdictionId: string, periodKey: string): string {
  return `${propertyId}|${jurisdictionId}|${periodKey}`;
}

export function buildPeriodGroup(
  jurisdictionId: string,
  period: ReturnPeriod,
  properties: Property[],
  bookingsByProperty: Map<string, Booking[]>,
  filings: Map<string, Filing>,
  today: ISODate,
): PeriodGroup {
  const returns = properties.map((property) => ({
    property,
    levyReturn: buildReturn(property, period, bookingsByProperty.get(property.id) ?? []),
    filing: filings.get(filingKey(property.id, jurisdictionId, period.key)) ?? null,
  }));
  return {
    jurisdictionId,
    period,
    returns,
    levyDuePence: returns.reduce((s, r) => s + r.levyReturn.levyDuePence, 0),
    payablePence: returns.reduce((s, r) => s + r.levyReturn.payablePence, 0),
    allFiled: returns.every((r) => r.filing?.filedAt),
    allPaid: returns.every((r) => r.filing?.paidAt),
    isOpen: period.end >= today,
  };
}

function loadForReturns(userId: string) {
  const properties = listProperties(userId);
  const bookings = listBookings(userId, { limit: 100_000 });
  const byProperty = new Map<string, Booking[]>();
  for (const b of bookings) byProperty.set(b.propertyId, [...(byProperty.get(b.propertyId) ?? []), b]);
  const filings = new Map(listFilings(userId).map((f) => [filingKey(f.propertyId, f.jurisdictionId, f.periodKey), f]));
  return { properties, byProperty, filings };
}

/** Every return period for every levy area the host has properties in, newest first. */
export function returnsOverview(userId: string, today: ISODate): PeriodGroup[] {
  const { properties, byProperty, filings } = loadForReturns(userId);
  const groups: PeriodGroup[] = [];
  const byJurisdiction = new Map<string, Property[]>();
  for (const p of properties) byJurisdiction.set(p.jurisdictionId, [...(byJurisdiction.get(p.jurisdictionId) ?? []), p]);
  for (const [jid, props] of byJurisdiction) {
    const j = getJurisdiction(jid);
    if (j.rule.kind === "none") continue;
    // Include the next period too once bookings for it exist, but at least up to today.
    for (const period of periodsBetween(j, today)) {
      groups.push(buildPeriodGroup(jid, period, props, byProperty, filings, today));
    }
  }
  return groups.sort((a, b) => b.period.end.localeCompare(a.period.end) || a.jurisdictionId.localeCompare(b.jurisdictionId));
}

export function returnDetail(userId: string, jurisdictionId: string, periodKey: string, today: ISODate): PeriodGroup | null {
  const j = findJurisdiction(jurisdictionId);
  if (!j || j.rule.kind === "none") return null;
  const period = periodByKey(j, periodKey);
  if (!period) return null;
  const { properties, byProperty, filings } = loadForReturns(userId);
  const props = properties.filter((p) => p.jurisdictionId === jurisdictionId);
  if (!props.length) return null;
  return buildPeriodGroup(jurisdictionId, period, props, byProperty, filings, today);
}

/* ---------- MTD ---------- */

export interface MtdOverview {
  status: MtdStatus;
  taxYear: number;
  quarters: QuarterSummary[];
  incomeByTaxYear: Record<number, Pence>;
}

/** Gross property income per booking: everything the guest paid except the levy. */
export function bookingIncome(b: Booking): Pence {
  return b.accommodationPence + b.cleaningFeePence + b.extrasPence;
}

export function mtdOverview(userId: string, taxYear: number): MtdOverview {
  const user = findUserById(userId);
  const bookings = listBookings(userId, { status: "confirmed", limit: 100_000 });
  const incomeByTaxYear: Record<number, Pence> = {};
  for (const b of bookings) {
    const ty = taxYearOf(b.checkIn);
    incomeByTaxYear[ty] = (incomeByTaxYear[ty] ?? 0) + bookingIncome(b);
  }
  // Add other self-employment income the host told us about to every year we know of.
  const qualifying: Record<number, Pence> = {};
  for (const [ty, v] of Object.entries(incomeByTaxYear)) qualifying[Number(ty)] = v + (user?.otherIncomePence ?? 0);

  const { start, end } = taxYearBounds(taxYear);
  const income = bookings
    .filter((b) => b.checkIn >= start && b.checkIn <= end)
    .map((b) => ({ date: b.checkIn, amountPence: bookingIncome(b), propertyId: b.propertyId }));
  const expenses = listExpenses(userId, start, end).map((e) => ({
    date: e.date,
    amountPence: e.amountPence,
    category: e.category,
    propertyId: e.propertyId,
  }));
  return {
    status: mtdStatus(qualifying),
    taxYear,
    quarters: summariseTaxYear(taxYear, income, expenses),
    incomeByTaxYear: qualifying,
  };
}

/* ---------- calendar ---------- */

export function complianceCalendar(userId: string, today: ISODate): ComplianceAlert[] {
  const properties = listProperties(userId);
  const filings = listFilings(userId);
  const filed = new Set<string>();
  const paid = new Set<string>();
  const byJurisdiction = new Map<string, Property[]>();
  for (const p of properties) byJurisdiction.set(p.jurisdictionId, [...(byJurisdiction.get(p.jurisdictionId) ?? []), p]);
  for (const [jid, props] of byJurisdiction) {
    const j = getJurisdiction(jid);
    for (const period of periodsBetween(j, addDays(today, 120))) {
      const mine = props.map((p) => filings.find((f) => f.propertyId === p.id && f.jurisdictionId === jid && f.periodKey === period.key));
      if (mine.every((f) => f?.filedAt)) filed.add(`${jid}|${period.key}`);
      if (mine.every((f) => f?.paidAt)) paid.add(`${jid}|${period.key}`);
    }
  }
  const mtd = mtdOverview(userId, taxYearOf(today));
  return buildCalendar({
    today,
    properties,
    filedPeriods: filed,
    paidPeriods: paid,
    mtdMandatedFrom: mtd.status.mandatedFrom,
  });
}

/* ---------- dashboard ---------- */

export interface DashboardStats {
  propertyCount: number;
  bookingCount: number;
  levyThisQuarterPence: Pence;
  owedNowPence: Pence;
  upcomingNights: number;
  incomeThisTaxYearPence: Pence;
}

export function dashboardStats(userId: string, today: ISODate): DashboardStats {
  const properties = listProperties(userId);
  const groups = returnsOverview(userId, today);
  const current = groups.filter((g) => g.isOpen);
  const owed = groups.filter((g) => !g.isOpen && !g.allPaid);
  const bookings = listBookings(userId, { limit: 100_000 });
  const ty = taxYearOf(today);
  const { start, end } = taxYearBounds(ty);
  return {
    propertyCount: properties.length,
    bookingCount: bookings.length,
    levyThisQuarterPence: current.reduce((s, g) => s + g.payablePence, 0),
    owedNowPence: owed.reduce(
      (s, g) => s + g.returns.filter((r) => !r.filing?.paidAt).reduce((t, r) => t + r.levyReturn.payablePence, 0),
      0,
    ),
    upcomingNights: bookings
      .filter((b) => b.status === "confirmed" && b.checkIn >= today && b.checkIn <= addDays(today, 30))
      .reduce((s, b) => s + Math.round((Date.parse(b.checkOut) - Date.parse(b.checkIn)) / 86_400_000), 0),
    incomeThisTaxYearPence: bookings
      .filter((b) => b.status === "confirmed" && b.checkIn >= start && b.checkIn <= end)
      .reduce((s, b) => s + bookingIncome(b), 0),
  };
}
