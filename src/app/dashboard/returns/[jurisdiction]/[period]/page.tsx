import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { diffDays, formatDate, formatMonth, todayUK } from "@/lib/dates";
import { CHANNEL_LABELS } from "@/lib/import/csv";
import { NOT_LIABLE_LABELS } from "@/lib/levy/engine";
import { getJurisdiction } from "@/lib/levy/jurisdictions";
import { formatGBP } from "@/lib/money";
import { returnDetail } from "@/lib/services";
import { Badge, FormMessage, Panel } from "@/components/ui";
import { groupStatus } from "../../status";
import { FilingControls } from "./filing-controls";
import type { NotLiableReason } from "@/lib/levy/types";

export const metadata: Metadata = { title: "Levy return" };

export default async function ReturnPage({ params }: { params: Promise<{ jurisdiction: string; period: string }> }) {
  const user = await requireUser();
  const { jurisdiction, period } = await params;
  const today = todayUK();
  const group = returnDetail(user.id, jurisdiction, period, today);
  if (!group) notFound();
  const j = getJurisdiction(jurisdiction);
  const p = group.period;
  const status = groupStatus(group, today);
  const isPercentage = j.rule.kind === "percentage";
  const cap = j.rule.kind === "percentage" ? j.rule.maxConsecutiveNights : null;
  const retention = group.returns[0]?.levyReturn.retentionRate;
  const warnings = [...new Set(group.returns.flatMap((r) => r.levyReturn.warnings))];

  return (
    <>
      <Link href="/dashboard/returns" className="no-print mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-thistle">
        <ArrowLeft className="size-4" aria-hidden /> All returns
      </Link>

      <div className="mb-8 flex flex-wrap items-start justify-between gap-6">
        <div>
          <h1 className="text-[2rem] font-bold">
            {j.name} visitor levy, {p.label}
          </h1>
          <p className="mt-2 text-muted">
            Stays from {formatDate(p.start, "long")} to {formatDate(p.end, "long")}. Prepared for {user.name}.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge tone={status.tone}>{status.label}</Badge>
            {!p.deadlinesConfirmed && <Badge tone="info">Dates assumed</Badge>}
          </div>
        </div>
        {group.allFiled && (
          <span className="stamp stamp-in text-2xl" aria-label={group.allPaid ? "Paid" : "Submitted"}>
            {group.allPaid ? "PAID" : "SUBMITTED"}
          </span>
        )}
      </div>

      <Panel className="mb-8 p-6">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="text-sm text-muted">Levy due</div>
            <div className="font-display text-3xl font-bold tabular">{formatGBP(group.levyDuePence)}</div>
          </div>
          <div>
            <div className="text-sm text-muted">{retention ? `You keep (${+(retention * 100).toFixed(2)}%)` : "You keep"}</div>
            <div className="font-display text-3xl font-bold tabular">
              {formatGBP(group.levyDuePence - group.payablePence)}
            </div>
          </div>
          <div>
            <div className="text-sm text-muted">You pay</div>
            <div className="font-display text-3xl font-bold tabular text-thistle">{formatGBP(group.payablePence)}</div>
          </div>
          <div className="text-sm">
            <div className="text-muted">Submit on</div>
            <a href={j.filing.platformUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-thistle underline">
              {j.filing.platform} <ExternalLink className="size-3.5" aria-hidden />
            </a>
            <div className="mt-2 text-muted">
              {p.submissionDue ? <>Return by {formatDate(p.submissionDue, "long")}</> : "Return date not published yet"}
              {p.paymentDue && (
                <>
                  <br />
                  Pay by {formatDate(p.paymentDue, "long")}
                </>
              )}
            </div>
          </div>
        </div>
        <div className="mt-6 border-t border-line pt-5">
          <FilingControls
            jurisdictionId={jurisdiction}
            periodKey={period}
            allFiled={group.allFiled}
            allPaid={group.allPaid}
            isOpen={group.isOpen}
            csvHref={`/dashboard/returns/${jurisdiction}/${period}/csv`}
          />
        </div>
      </Panel>

      {warnings.length > 0 && (
        <div className="mb-8 flex flex-col gap-2">
          {warnings.map((w) => (
            <FormMessage key={w} tone="info">
              {w}
            </FormMessage>
          ))}
        </div>
      )}

      {group.returns.map(({ property, levyReturn: r, filing }) => {
        const excluded = Object.entries(r.excludedBookings) as [NotLiableReason, number][];
        return (
          <section key={property.id} className="mb-12 break-inside-avoid-page">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3 border-b-2 border-ink pb-2">
              <h2 className="text-2xl font-bold">{property.name}</h2>
              <div className="text-sm text-muted">
                {property.licenceNumber && <>Licence {property.licenceNumber}. </>}
                {filing?.filedAt && <>Submitted {formatDate(filing.filedAt.slice(0, 10))}{filing.reference ? `, ref ${filing.reference}` : ""}. </>}
                {filing?.paidAt && <>Paid {formatDate(filing.paidAt.slice(0, 10))}.</>}
              </div>
            </div>

            <h3 className="mb-2 text-lg font-semibold">Figures for the return</h3>
            <p className="mb-3 max-w-3xl text-sm text-muted">
              {isPercentage
                ? `Monthly totals in the form ${j.filing.platform} asks for. Accommodation revenue is what guests paid for accommodation, without the levy, extras or optional cleaning.`
                : "Person-nights and levy by month, for your return to the Welsh Revenue Authority."}
            </p>
            <div className="mb-8 overflow-x-auto rounded-lg border border-line bg-surface">
              <table className="ledger">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th className="num">Stays</th>
                    <th className="num">Nights</th>
                    {isPercentage && <th className="num">Accommodation revenue</th>}
                    {isPercentage && j.bookingsMadeFrom && <th className="num">From stays booked before {formatDate(j.bookingsMadeFrom)}</th>}
                    {cap && <th className="num">From nights beyond {cap}</th>}
                    {!isPercentage && <th className="num">Person-nights</th>}
                    <th className="num">Levy</th>
                  </tr>
                </thead>
                <tbody>
                  {r.months.map((m) => (
                    <tr key={m.month}>
                      <td>{formatMonth(m.month)}</td>
                      <td className="num">{m.bookings}</td>
                      <td className="num">{m.occupiedNights}</td>
                      {isPercentage && <td className="num">{formatGBP(m.accommodationRevenuePence)}</td>}
                      {isPercentage && j.bookingsMadeFrom && <td className="num">{formatGBP(m.bookedBeforeTriggerRevenuePence)}</td>}
                      {cap && <td className="num">{formatGBP(m.beyondCapRevenuePence)}</td>}
                      {!isPercentage && <td className="num">{m.personNights}</td>}
                      <td className="num">{formatGBP(m.levyPence)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Total</td>
                    <td className="num">{r.months.reduce((s, m) => s + m.bookings, 0)}</td>
                    <td className="num">{r.months.reduce((s, m) => s + m.occupiedNights, 0)}</td>
                    {isPercentage && <td className="num">{formatGBP(r.months.reduce((s, m) => s + m.accommodationRevenuePence, 0))}</td>}
                    {isPercentage && j.bookingsMadeFrom && <td className="num">{formatGBP(r.months.reduce((s, m) => s + m.bookedBeforeTriggerRevenuePence, 0))}</td>}
                    {cap && <td className="num">{formatGBP(r.months.reduce((s, m) => s + m.beyondCapRevenuePence, 0))}</td>}
                    {!isPercentage && <td className="num">{r.personNights}</td>}
                    <td className="num">{formatGBP(r.levyDuePence)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <h3 className="mb-2 text-lg font-semibold">Stays in this return</h3>
            {r.lines.length === 0 ? (
              <p className="text-sm text-muted">No stays at this property in this period.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-line bg-surface">
                <table className="ledger">
                  <thead>
                    <tr>
                      <th>Check-in</th>
                      <th>Guest</th>
                      <th>Channel</th>
                      <th className="num">Nights</th>
                      <th>How it was worked out</th>
                      <th className="num">Levy</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.lines.map(({ booking: b, result }) => (
                      <tr key={b.id}>
                        <td className="whitespace-nowrap">
                          <Link href={`/dashboard/bookings/${b.id}`} className="underline-offset-2 hover:underline">
                            {formatDate(b.checkIn)}
                          </Link>
                        </td>
                        <td>
                          {b.guestName ?? "—"}
                          {b.reference && <div className="text-[0.75rem] text-muted">{b.reference}</div>}
                        </td>
                        <td>{CHANNEL_LABELS[b.channel as keyof typeof CHANNEL_LABELS] ?? b.channel}</td>
                        <td className="num">{diffDays(b.checkIn, b.checkOut)}</td>
                        <td className="text-[0.8125rem] text-ink-soft">
                          {result.working.join(". ")}
                          {result.warnings.length > 0 && <span className="block text-amber">Estimate: see note above.</span>}
                        </td>
                        <td className="num font-semibold">{result.liable ? formatGBP(result.levyPence) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {excluded.length > 0 && (
              <p className="mt-3 text-sm text-muted">
                Left out of the levy:{" "}
                {excluded.map(([reason, n]) => `${n} × ${NOT_LIABLE_LABELS[reason].toLowerCase()}`).join("; ")}.
              </p>
            )}
          </section>
        );
      })}

      <p className="border-t border-line pt-5 text-[0.8125rem] text-muted">
        Prepared by HostLedger on {formatDate(today, "long")} from the bookings you recorded, using {j.authority}&apos;s published rules
        (checked {formatDate(j.lastChecked, "long")}). HostLedger is software, not tax advice: you&apos;re responsible for the return you submit.
      </p>
    </>
  );
}
