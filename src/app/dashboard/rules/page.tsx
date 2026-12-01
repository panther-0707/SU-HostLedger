import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/dates";
import { listProperties } from "@/lib/data/repo";
import { describeRate, JURISDICTIONS, NATION_LABELS } from "@/lib/levy/jurisdictions";
import { Badge, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Rules by area" };

const NATIONS = ["scotland", "wales", "england", "northern_ireland"] as const;

export default async function RulesPage() {
  const user = await requireUser();
  const mine = new Set(listProperties(user.id).map((p) => p.jurisdictionId));

  return (
    <>
      <PageHeader
        title="Rules by area"
        description="The rules HostLedger uses for each place, in plain English, with links to the official source. Where a council hasn't published a detail yet, we say so."
      />
      <div className="flex flex-col gap-12">
        {NATIONS.map((n) => (
          <section key={n}>
            <h2 className="mb-4 border-b-2 border-ink pb-2 text-2xl font-bold">{NATION_LABELS[n]}</h2>
            <div className="flex flex-col gap-8">
              {JURISDICTIONS.filter((j) => j.nation === n).map((j) => (
                <article key={j.id} id={j.id} className="scroll-mt-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-bold">{j.name}</h3>
                    {mine.has(j.id) && <Badge tone="info">You let here</Badge>}
                    {j.hasUnconfirmedDetails && <Badge tone="soon">Some details unconfirmed</Badge>}
                  </div>
                  <p className="mt-1 max-w-3xl text-ink-soft">{j.summary}</p>
                  <dl className="mt-3 grid max-w-3xl gap-x-8 gap-y-2 text-sm sm:grid-cols-[11rem_1fr]">
                    <dt className="text-muted">Rate</dt>
                    <dd>{describeRate(j)}</dd>
                    {j.liveFrom && (
                      <>
                        <dt className="text-muted">Starts</dt>
                        <dd>Stays from {formatDate(j.liveFrom, "long")}</dd>
                      </>
                    )}
                    {j.bookingsMadeFrom && (
                      <>
                        <dt className="text-muted">Applies to bookings made</dt>
                        <dd>On or after {formatDate(j.bookingsMadeFrom, "long")}</dd>
                      </>
                    )}
                    {j.filing.frequency !== "none" && (
                      <>
                        <dt className="text-muted">Returns</dt>
                        <dd>
                          {j.filing.frequency === "quarterly" ? "Quarterly" : "Quarterly or yearly"} on {j.filing.platform}
                          {!j.filing.deadlinesConfirmed && " (timetable not yet confirmed)"}
                        </dd>
                      </>
                    )}
                    {j.registration && (
                      <>
                        <dt className="text-muted">Register</dt>
                        <dd>
                          {j.registration.name}
                          {j.registration.deadline && `, by ${formatDate(j.registration.deadline, "long")}`}
                          {!j.registration.deadlineConfirmed && " (expected)"}
                        </dd>
                      </>
                    )}
                  </dl>
                  {j.notes.length > 0 && (
                    <ul className="mt-3 max-w-3xl list-disc pl-5 text-sm text-ink-soft">
                      {j.notes.map((note) => (
                        <li key={note} className="mt-1">
                          {note}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.8125rem]">
                    {j.sources.map((s) => (
                      <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-thistle">
                        {s.title} <ExternalLink className="size-3" aria-hidden />
                      </a>
                    ))}
                    <span className="text-muted">Checked {formatDate(j.lastChecked)}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
