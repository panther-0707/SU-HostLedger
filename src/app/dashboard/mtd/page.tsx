import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { accessFor } from "@/lib/billing/access";
import { EmptyState, LinkButton } from "@/components/ui";
import { formatDate, todayUK, minDate } from "@/lib/dates";
import { listExpenses, listProperties } from "@/lib/data/repo";
import { formatGBP } from "@/lib/money";
import { expenseCategoryLabel, finalDeclarationDue, MTD_PHASES, taxYearBounds, taxYearLabel, taxYearOf } from "@/lib/mtd/mtd";
import { mtdOverview } from "@/lib/services";
import { severityFor } from "@/lib/compliance/calendar";
import { Badge, FormMessage, PageHeader, Panel, SEVERITY_LABEL, cx } from "@/components/ui";
import { DeleteExpense, ExpenseForm } from "./expense-form";

export const metadata: Metadata = { title: "Making Tax Digital" };

export default async function MtdPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const user = await requireUser();
  const today = todayUK();
  if (!accessFor(user, today).canUseMtd) {
    return (
      <>
        <PageHeader title="Making Tax Digital" />
        <EmptyState
          title="Making Tax Digital is part of Host + MTD"
          body="Your Host plan covers levies, registers and licences. Switch to Host + MTD for quarterly income and expense figures in the layout HMRC asks for."
          action={<LinkButton href="/dashboard/billing">See plans</LinkButton>}
        />
      </>
    );
  }
  const current = taxYearOf(today);
  const { year: yearParam } = await searchParams;
  const year = Number(yearParam) >= 2020 && Number(yearParam) <= current + 1 ? Number(yearParam) : current;
  const o = mtdOverview(user.id, year);
  const { start, end } = taxYearBounds(year);
  const expenses = listExpenses(user.id, start, end);
  const properties = listProperties(user.id);
  const propName = new Map(properties.map((p) => [p.id, p.name]));
  const mandatedThisYear = o.status.mandatedFromTaxYear !== null && year >= o.status.mandatedFromTaxYear;
  const years = [current - 1, current, current + 1];

  return (
    <>
      <PageHeader
        title="Making Tax Digital"
        description="Your property income and expenses, grouped into the quarters HMRC asks for. Use these figures in your MTD-compatible software."
      />

      <Panel className={cx("mb-8 p-6", o.status.mandatedFrom ? "border-thistle" : "")}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-xl font-bold">
              {o.status.mandatedFrom ? `MTD applies to you from ${formatDate(o.status.mandatedFrom, "long")}` : "MTD doesn't apply to you yet"}
            </h2>
            <p className="mt-2 text-ink-soft">{o.status.explanation}</p>
            <p className="mt-2 text-sm text-muted">
              Based on your bookings in HostLedger
              {user.otherIncomePence > 0 ? ` plus ${formatGBP(user.otherIncomePence)} a year of other self-employed or property income` : ""}.{" "}
              <Link href="/dashboard/settings" className="font-semibold text-thistle underline">
                {user.otherIncomePence > 0 ? "Change" : "Add other income"}
              </Link>
            </p>
          </div>
          <table className="ledger w-auto min-w-64 text-sm">
            <thead>
              <tr>
                <th>Tax year</th>
                <th className="num">Qualifying income</th>
              </tr>
            </thead>
            <tbody>
              {MTD_PHASES.map((ph) => (
                <tr key={ph.basedOnTaxYear}>
                  <td>
                    {taxYearLabel(ph.basedOnTaxYear)}
                    <div className="text-[0.75rem] text-muted">over £{(ph.thresholdPence / 100).toLocaleString("en-GB")} → MTD from April {ph.startsOn.slice(0, 4)}</div>
                  </td>
                  <td className="num">
                    {o.incomeByTaxYear[ph.basedOnTaxYear] !== undefined ? formatGBP(o.incomeByTaxYear[ph.basedOnTaxYear]) : <span className="text-muted">No data</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-2xl font-bold">Quarterly figures, {taxYearLabel(year)}</h2>
        <nav aria-label="Tax year" className="flex gap-1 rounded-md border border-line bg-surface p-1">
          {years.map((y) => (
            <Link
              key={y}
              href={`/dashboard/mtd?year=${y}`}
              aria-current={y === year ? "page" : undefined}
              className={cx("rounded px-3 py-1.5 text-sm font-semibold", y === year ? "bg-ink text-white" : "text-ink-soft hover:bg-thistle-tint")}
            >
              {taxYearLabel(y)}
            </Link>
          ))}
        </nav>
      </div>

      {!mandatedThisYear && (
        <div className="mb-4">
          <FormMessage tone="info">
            You don&apos;t need to send quarterly updates for {taxYearLabel(year)}, but keeping these figures makes your tax return quicker.
          </FormMessage>
        </div>
      )}

      <div className="mb-3 overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="ledger">
          <thead>
            <tr>
              <th>Quarter</th>
              <th className="num">Income</th>
              <th className="num">Expenses</th>
              <th className="num">Profit</th>
              <th className="num">Year to date</th>
              <th>Update due</th>
            </tr>
          </thead>
          <tbody>
            {o.quarters.map((q) => {
              const sev = q.end >= today ? null : severityFor(q.updateDue, today);
              return (
                <tr key={q.index}>
                  <td>
                    <span className="font-semibold">Q{q.index}</span> {q.label}
                  </td>
                  <td className="num">{formatGBP(q.incomePence)}</td>
                  <td className="num">{formatGBP(q.expensesPence)}</td>
                  <td className="num font-semibold">{formatGBP(q.profitPence)}</td>
                  <td className="num">
                    {formatGBP(q.cumulativeIncomePence - q.cumulativeExpensesPence)}
                    <div className="text-[0.75rem] text-muted">
                      {formatGBP(q.cumulativeIncomePence)} in, {formatGBP(q.cumulativeExpensesPence)} out
                    </div>
                  </td>
                  <td className="whitespace-nowrap">
                    {formatDate(q.updateDue)}
                    {mandatedThisYear && (
                      <div className="mt-1">
                        {sev ? <Badge tone={sev}>{sev === "overdue" ? "Date passed" : SEVERITY_LABEL[sev]}</Badge> : <Badge tone="neutral">Quarter running</Badge>}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td>Year</td>
              <td className="num">{formatGBP(o.quarters[3].cumulativeIncomePence)}</td>
              <td className="num">{formatGBP(o.quarters[3].cumulativeExpensesPence)}</td>
              <td className="num">{formatGBP(o.quarters[3].cumulativeIncomePence - o.quarters[3].cumulativeExpensesPence)}</td>
              <td />
              <td className="whitespace-nowrap text-sm font-normal">Tax return by {formatDate(finalDeclarationDue(year))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="mb-10 text-[0.8125rem] text-muted">
        Income is everything guests paid except the levy (accommodation, cleaning and extras), counted on the check-in date. If you use cash
        basis, HMRC counts income when you receive it, so payouts that land in a different quarter may move. HostLedger doesn&apos;t send updates
        to HMRC yet.{" "}
        <a href={`/dashboard/mtd/csv?year=${year}`} className="font-semibold text-thistle underline">
          Download these figures as CSV
        </a>
        .
      </p>

      <section>
        <h2 className="mb-1 text-2xl font-bold">Expenses</h2>
        <p className="mb-5 text-sm text-muted">Add costs as you go so each quarter&apos;s figures are ready when the update is due.</p>
        <Panel className="mb-6 p-5">
          <ExpenseForm properties={properties.map((p) => ({ id: p.id, name: p.name }))} defaultDate={minDate(today, end)} />
        </Panel>
        {expenses.length > 0 && (
          <>
            <div className="mb-6 flex flex-wrap gap-x-8 gap-y-3">
              {Object.entries(
                expenses.reduce<Record<string, number>>((acc, e) => ({ ...acc, [e.category]: (acc[e.category] ?? 0) + e.amountPence }), {}),
              )
                .sort((a, b) => b[1] - a[1])
                .map(([cat, total]) => (
                  <div key={cat} className="text-sm">
                    <div className="text-muted">{expenseCategoryLabel(cat)}</div>
                    <div className="font-semibold tabular">{formatGBP(total)}</div>
                  </div>
                ))}
            </div>
            <ExpenseTable rows={expenses.slice(0, 25)} propName={propName} />
            {expenses.length > 25 && (
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-semibold text-thistle">Show {expenses.length - 25} older expenses</summary>
                <div className="mt-3">
                  <ExpenseTable rows={expenses.slice(25)} propName={propName} />
                </div>
              </details>
            )}
          </>
        )}
      </section>
    </>
  );
}

function ExpenseTable({
  rows,
  propName,
}: {
  rows: { id: string; date: string; category: string; description: string; propertyId: string | null; amountPence: number }[];
  propName: Map<string, string>;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-surface">
      <table className="ledger">
        <thead>
          <tr>
            <th>Date</th>
            <th>Category</th>
            <th>What for</th>
            <th>Property</th>
            <th className="num">Amount</th>
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.id}>
              <td className="whitespace-nowrap">{formatDate(e.date)}</td>
              <td>{expenseCategoryLabel(e.category)}</td>
              <td>{e.description || <span className="text-muted">—</span>}</td>
              <td>{e.propertyId ? propName.get(e.propertyId) : <span className="text-muted">Shared</span>}</td>
              <td className="num">{formatGBP(e.amountPence)}</td>
              <td className="text-right">
                <DeleteExpense id={e.id} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
