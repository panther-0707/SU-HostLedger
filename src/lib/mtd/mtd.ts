import { isWithin, type ISODate } from "@/lib/dates";
import type { Pence } from "@/lib/money";

/**
 * Making Tax Digital for Income Tax.
 *
 * Sole traders and landlords whose qualifying income (gross self-employment
 * plus property income) is over the threshold must keep digital records and
 * send HMRC an update every quarter.
 *
 * Phasing (GOV.UK):
 *  - from 6 April 2026 if 2024/25 qualifying income was over £50,000
 *  - from 6 April 2027 if 2025/26 qualifying income was over £30,000
 *  - from 6 April 2028 if 2026/27 qualifying income was over £20,000
 *
 * Quarterly update periods follow the tax year (6 April to 5 April), and each
 * update is due on the 7th of the second month after the period ends.
 */

export interface MtdPhase {
  startsOn: ISODate;
  basedOnTaxYear: number; // starting year, e.g. 2024 for 2024/25
  thresholdPence: Pence;
}

export const MTD_PHASES: MtdPhase[] = [
  { startsOn: "2026-04-06", basedOnTaxYear: 2024, thresholdPence: 5_000_000 },
  { startsOn: "2027-04-06", basedOnTaxYear: 2025, thresholdPence: 3_000_000 },
  { startsOn: "2028-04-06", basedOnTaxYear: 2026, thresholdPence: 2_000_000 },
];

export interface TaxQuarter {
  index: 1 | 2 | 3 | 4;
  label: string;
  start: ISODate;
  end: ISODate;
  updateDue: ISODate;
}

export function taxYearOf(iso: ISODate): number {
  const year = Number(iso.slice(0, 4));
  return iso.slice(5) >= "04-06" ? year : year - 1;
}

export function taxYearLabel(startYear: number): string {
  return `${startYear}/${String((startYear + 1) % 100).padStart(2, "0")}`;
}

export function taxYearBounds(startYear: number): { start: ISODate; end: ISODate } {
  return { start: `${startYear}-04-06`, end: `${startYear + 1}-04-05` };
}

export function taxQuarters(startYear: number): TaxQuarter[] {
  const y = startYear;
  const y1 = startYear + 1;
  return [
    { index: 1, label: "6 Apr – 5 Jul", start: `${y}-04-06`, end: `${y}-07-05`, updateDue: `${y}-08-07` },
    { index: 2, label: "6 Jul – 5 Oct", start: `${y}-07-06`, end: `${y}-10-05`, updateDue: `${y}-11-07` },
    { index: 3, label: "6 Oct – 5 Jan", start: `${y}-10-06`, end: `${y1}-01-05`, updateDue: `${y1}-02-07` },
    { index: 4, label: "6 Jan – 5 Apr", start: `${y1}-01-06`, end: `${y1}-04-05`, updateDue: `${y1}-05-07` },
  ];
}

/** The tax return (final declaration) for a tax year is due on 31 January after it ends. */
export function finalDeclarationDue(startYear: number): ISODate {
  return `${startYear + 2}-01-31`;
}

export interface MtdStatus {
  /** First tax year (start year) the user must use MTD, or null if not on current figures. */
  mandatedFromTaxYear: number | null;
  mandatedFrom: ISODate | null;
  explanation: string;
}

/**
 * Work out when MTD applies, given qualifying income per tax year.
 * Income for years we don't know is treated as unknown (not zero).
 */
export function mtdStatus(incomeByTaxYear: Record<number, Pence | undefined>): MtdStatus {
  for (const phase of MTD_PHASES) {
    const income = incomeByTaxYear[phase.basedOnTaxYear];
    if (income !== undefined && income > phase.thresholdPence) {
      const ty = taxYearOf(phase.startsOn);
      return {
        mandatedFromTaxYear: ty,
        mandatedFrom: phase.startsOn,
        explanation: `Your ${taxYearLabel(phase.basedOnTaxYear)} qualifying income is over £${(phase.thresholdPence / 100).toLocaleString("en-GB")}, so you must use Making Tax Digital from ${formatLong(phase.startsOn)}.`,
      };
    }
  }
  return {
    mandatedFromTaxYear: null,
    mandatedFrom: null,
    explanation:
      "On the figures in HostLedger you're under the thresholds so far. MTD will reach qualifying income over £20,000 from 6 April 2028.",
  };
}

function formatLong(iso: ISODate): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}

export interface IncomeItem {
  date: ISODate;
  amountPence: Pence;
  propertyId: string;
}

export interface ExpenseItem {
  date: ISODate;
  amountPence: Pence;
  category: string;
  propertyId: string | null;
}

export interface QuarterSummary extends TaxQuarter {
  incomePence: Pence;
  expensesPence: Pence;
  profitPence: Pence;
  cumulativeIncomePence: Pence;
  cumulativeExpensesPence: Pence;
  expensesByCategory: Record<string, Pence>;
}

/**
 * HMRC quarterly updates are cumulative: each one covers the tax year so far.
 * We show both the quarter on its own and the running totals.
 */
export function summariseTaxYear(startYear: number, income: IncomeItem[], expenses: ExpenseItem[]): QuarterSummary[] {
  let cumIn = 0;
  let cumEx = 0;
  return taxQuarters(startYear).map((q) => {
    const inc = income.filter((i) => isWithin(i.date, q.start, q.end)).reduce((s, i) => s + i.amountPence, 0);
    const exItems = expenses.filter((e) => isWithin(e.date, q.start, q.end));
    const ex = exItems.reduce((s, e) => s + e.amountPence, 0);
    const byCat: Record<string, Pence> = {};
    for (const e of exItems) byCat[e.category] = (byCat[e.category] ?? 0) + e.amountPence;
    cumIn += inc;
    cumEx += ex;
    return {
      ...q,
      incomePence: inc,
      expensesPence: ex,
      profitPence: inc - ex,
      cumulativeIncomePence: cumIn,
      cumulativeExpensesPence: cumEx,
      expensesByCategory: byCat,
    };
  });
}

/** Expense categories, simplified from HMRC's property income categories. */
export const EXPENSE_CATEGORIES = [
  { id: "repairs", label: "Repairs and maintenance" },
  { id: "cleaning", label: "Cleaning and laundry" },
  { id: "utilities", label: "Utilities and council tax" },
  { id: "insurance", label: "Insurance" },
  { id: "agent_fees", label: "Platform and agent fees" },
  { id: "professional_fees", label: "Accountancy and legal fees" },
  { id: "supplies", label: "Guest supplies" },
  { id: "finance", label: "Mortgage interest (restricted relief)" },
  { id: "other", label: "Other allowable expenses" },
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]["id"];

export function expenseCategoryLabel(id: string): string {
  return EXPENSE_CATEGORIES.find((c) => c.id === id)?.label ?? id;
}
