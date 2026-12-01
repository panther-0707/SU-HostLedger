import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, ExternalLink } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import type { ComplianceAlert, Severity } from "@/lib/compliance/calendar";
import { REGULATION_UPDATES } from "@/lib/compliance/updates";
import { formatDate, todayUK } from "@/lib/dates";
import { listProperties } from "@/lib/data/repo";
import { getJurisdiction } from "@/lib/levy/jurisdictions";
import { complianceCalendar } from "@/lib/services";
import { Badge, EmptyState, LinkButton, PageHeader, SEVERITY_LABEL, cx } from "@/components/ui";

export const metadata: Metadata = { title: "Deadlines" };

const SECTIONS: { title: string; severities: Severity[]; empty?: string }[] = [
  { title: "Needs doing now", severities: ["overdue", "soon"], empty: "Nothing overdue or due in the next two weeks." },
  { title: "Coming up", severities: ["upcoming"] },
  { title: "Good to know", severities: ["info"] },
];

function AlertRow({ a }: { a: ComplianceAlert }) {
  return (
    <li className="grid gap-x-6 gap-y-1 border-b border-line py-4 last:border-b-0 sm:grid-cols-[8.5rem_1fr]">
      <div className="text-sm">
        {a.date ? <div className="font-semibold tabular">{formatDate(a.date)}</div> : <div className="text-muted">No date</div>}
        <Badge tone={a.severity} className="mt-1">
          {SEVERITY_LABEL[a.severity]}
        </Badge>
      </div>
      <div>
        <Link href={a.href} className="font-semibold underline-offset-2 hover:underline">
          {a.title}
        </Link>
        <p className="mt-0.5 text-sm text-ink-soft">{a.body}</p>
      </div>
    </li>
  );
}

export default async function DeadlinesPage() {
  const user = await requireUser();
  const today = todayUK();
  const alerts = complianceCalendar(user.id, today);
  const properties = listProperties(user.id);
  const nations = new Set(properties.map((p) => getJurisdiction(p.jurisdictionId).nation));
  const updates = REGULATION_UPDATES.filter((u) => u.nations.some((n) => nations.has(n)));
  const done = alerts.filter((a) => a.severity === "done");

  return (
    <>
      <PageHeader
        title="Deadlines"
        description="Every return, payment, register and licence date for your properties, worked out from the rules where each one is."
        actions={
          properties.length > 0 && (
            <a href="/dashboard/deadlines/ics" className="inline-flex h-10 items-center gap-2 rounded-md border border-line-strong bg-surface px-4 text-[0.9375rem] font-semibold hover:border-ink">
              <CalendarPlus className="size-4" aria-hidden /> Add to my calendar
            </a>
          )
        }
      />

      {properties.length === 0 ? (
        <EmptyState
          title="No properties yet"
          body="Add a property and HostLedger will list every deadline that applies to it."
          action={<LinkButton href="/dashboard/properties/new">Add property</LinkButton>}
        />
      ) : (
        <div className="grid gap-10 lg:grid-cols-[1fr_20rem]">
          <div className="flex flex-col gap-10">
            {SECTIONS.map((s) => {
              const items = alerts.filter((a) => s.severities.includes(a.severity));
              if (!items.length && !s.empty) return null;
              return (
                <section key={s.title}>
                  <h2 className="mb-2 text-xl font-bold">{s.title}</h2>
                  {items.length ? (
                    <ul className="rounded-lg border border-line bg-surface px-5">
                      {items.map((a) => (
                        <AlertRow key={a.id} a={a} />
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted">{s.empty}</p>
                  )}
                </section>
              );
            })}
            {done.length > 0 && (
              <details className="group">
                <summary className="cursor-pointer text-sm font-semibold text-thistle">
                  Show {done.length} completed item{done.length === 1 ? "" : "s"}
                </summary>
                <ul className="mt-3 rounded-lg border border-line bg-surface px-5">
                  {done.map((a) => (
                    <AlertRow key={a.id} a={a} />
                  ))}
                </ul>
              </details>
            )}
          </div>

          <aside>
            <h2 className="mb-1 text-xl font-bold">What&apos;s changing</h2>
            <p className="mb-4 text-sm text-muted">Rule changes in the places you let, newest first.</p>
            <ol className="flex flex-col gap-0 border-l-2 border-line">
              {updates.map((u) => {
                const future = u.date > today;
                return (
                  <li key={u.title} className="relative pb-6 pl-5">
                    <span
                      className={cx(
                        "absolute -left-[7px] top-1.5 size-3 rounded-full border-2",
                        future ? "border-thistle bg-surface" : "border-ink bg-ink",
                      )}
                      aria-hidden
                    />
                    <div className="text-[0.8125rem] font-semibold text-muted">
                      {formatDate(u.date)} {future ? "(coming)" : ""}
                    </div>
                    <div className="font-semibold">{u.title}</div>
                    <p className="mt-0.5 text-sm text-ink-soft">{u.body}</p>
                    <a href={u.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[0.8125rem] font-semibold text-thistle">
                      Source <ExternalLink className="size-3" aria-hidden />
                    </a>
                  </li>
                );
              })}
            </ol>
          </aside>
        </div>
      )}
    </>
  );
}
