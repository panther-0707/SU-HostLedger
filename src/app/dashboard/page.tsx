import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { formatDate, todayUK } from "@/lib/dates";
import { listProperties } from "@/lib/data/repo";
import { getJurisdiction } from "@/lib/levy/jurisdictions";
import { formatGBP } from "@/lib/money";
import { taxYearLabel, taxYearOf } from "@/lib/mtd/mtd";
import { complianceCalendar, dashboardStats, returnsOverview } from "@/lib/services";
import { Badge, FormMessage, LinkButton, Panel, SEVERITY_LABEL, Stat, cx } from "@/components/ui";
import { groupStatus } from "./returns/status";

export const metadata: Metadata = { title: "Overview" };

function greeting(): string {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/London" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ verified?: string; resent?: string; reset?: string }> }) {
  const q = await searchParams;
  const user = await requireUser();
  const today = todayUK();
  const stats = dashboardStats(user.id, today);
  const alerts = complianceCalendar(user.id, today);
  const todo = alerts.filter((a) => a.severity === "overdue" || a.severity === "soon");
  const next = alerts.filter((a) => a.severity === "upcoming").slice(0, 3);
  const groups = returnsOverview(user.id, today).slice(0, 4);
  const properties = listProperties(user.id);
  const firstName = user.name.split(" ")[0];

  const steps = [
    { done: stats.propertyCount > 0, label: "Add a property", href: "/dashboard/properties/new" },
    { done: stats.bookingCount > 0, label: "Bring in its bookings", href: "/dashboard/import" },
    { done: groups.some((g) => g.allFiled), label: "Submit your first levy return", href: "/dashboard/returns" },
  ];
  const onboarding = steps.some((s) => !s.done) && stats.bookingCount < 5;

  return (
    <>
      {q.verified === "1" && <div className="mb-6"><FormMessage tone="success">Email confirmed. Thanks!</FormMessage></div>}
      {q.verified === "0" && <div className="mb-6"><FormMessage tone="error">That confirmation link has expired or was already used. Use the button at the top of the page to get a new one.</FormMessage></div>}
      {q.resent === "1" && <div className="mb-6"><FormMessage tone="info">Sent. Check your inbox, and your junk folder, for a new confirmation link.</FormMessage></div>}
      {q.reset === "1" && <div className="mb-6"><FormMessage tone="success">Password changed. You&apos;re signed in.</FormMessage></div>}
      <div className="mb-8">
        <h1 className="text-[2rem] font-bold">
          {greeting()}, {firstName}
        </h1>
        <p className="mt-1 text-muted">
          {todo.length === 0
            ? "Nothing needs doing right now."
            : `${todo.length} thing${todo.length === 1 ? " needs" : "s need"} your attention.`}
        </p>
      </div>

      {onboarding && (
        <Panel className="mb-8 border-thistle p-6">
          <h2 className="text-xl font-bold">Get set up</h2>
          <ol className="mt-4 flex flex-col gap-3">
            {steps.map((s, i) => (
              <li key={s.label} className="flex items-center gap-3">
                <span
                  className={cx(
                    "inline-flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                    s.done ? "bg-moss text-white" : "border-2 border-line-strong text-muted",
                  )}
                  aria-hidden
                >
                  {s.done ? <Check className="size-4" /> : i + 1}
                </span>
                {s.done ? (
                  <span className="text-muted line-through">{s.label}</span>
                ) : (
                  <Link href={s.href} className="font-semibold text-thistle underline">
                    {s.label}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </Panel>
      )}

      <div className="mb-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Levy to pay now" value={formatGBP(stats.owedNowPence)} note="Closed quarters not yet paid" />
        <Stat label="Levy building this quarter" value={formatGBP(stats.levyThisQuarterPence)} note="After the share you keep" />
        <Stat label="Nights booked, next 30 days" value={stats.upcomingNights} />
        <Stat label={`Income booked, ${taxYearLabel(taxYearOf(today))}`} value={formatGBP(stats.incomeThisTaxYearPence)} note="Includes stays still to come" />
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-xl font-bold">Needs doing</h2>
            <Link href="/dashboard/deadlines" className="text-sm font-semibold text-thistle">
              All deadlines
            </Link>
          </div>
          {todo.length === 0 && next.length === 0 ? (
            <p className="rounded-lg border border-line bg-surface p-5 text-sm text-muted">You&apos;re up to date.</p>
          ) : (
            <ul className="rounded-lg border border-line bg-surface px-5">
              {[...todo, ...next].slice(0, 6).map((a) => (
                <li key={a.id} className="flex items-start gap-4 border-b border-line py-4 last:border-b-0">
                  <Badge tone={a.severity} className="mt-0.5 w-20 justify-center">
                    {SEVERITY_LABEL[a.severity]}
                  </Badge>
                  <div className="min-w-0 flex-1">
                    <Link href={a.href} className="font-semibold underline-offset-2 hover:underline">
                      {a.title}
                    </Link>
                    <p className="mt-0.5 text-sm text-ink-soft">{a.body}</p>
                  </div>
                  {a.date && <div className="hidden shrink-0 text-sm tabular text-muted sm:block">{formatDate(a.date)}</div>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="flex flex-col gap-8">
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-xl font-bold">Latest returns</h2>
              <Link href="/dashboard/returns" className="text-sm font-semibold text-thistle">
                All returns
              </Link>
            </div>
            {groups.length === 0 ? (
              <p className="rounded-lg border border-line bg-surface p-5 text-sm text-muted">No levy returns yet.</p>
            ) : (
              <ul className="rounded-lg border border-line bg-surface">
                {groups.map((g) => {
                  const st = groupStatus(g, today);
                  return (
                    <li key={`${g.jurisdictionId}-${g.period.key}`} className="border-b border-line last:border-b-0">
                      <Link href={`/dashboard/returns/${g.jurisdictionId}/${g.period.key}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-thistle-tint">
                        <span>
                          <span className="block font-semibold">
                            {getJurisdiction(g.jurisdictionId).name}, {g.period.label}
                          </span>
                          <Badge tone={st.tone} className="mt-1">
                            {st.label}
                          </Badge>
                        </span>
                        <span className="font-semibold tabular">{formatGBP(g.payablePence)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-xl font-bold">Add bookings</h2>
            <div className="flex flex-col gap-2">
              <LinkButton href="/dashboard/import" variant="secondary">
                Import a CSV
              </LinkButton>
              <LinkButton href="/dashboard/email" variant="secondary">
                Paste a confirmation email
              </LinkButton>
              <LinkButton href={properties.length ? "/dashboard/bookings/new" : "/dashboard/properties/new"} variant="secondary">
                Add one by hand
              </LinkButton>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
