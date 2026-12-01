import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { formatDate, todayUK } from "@/lib/dates";
import { listProperties } from "@/lib/data/repo";
import { getJurisdiction } from "@/lib/levy/jurisdictions";
import { formatGBP } from "@/lib/money";
import { returnsOverview } from "@/lib/services";
import { Badge, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { groupStatus } from "./status";

export const metadata: Metadata = { title: "Levy returns" };

export default async function ReturnsPage() {
  const user = await requireUser();
  const today = todayUK();
  const groups = returnsOverview(user.id, today);
  const properties = listProperties(user.id);
  const noLevyProps = properties.filter((p) => getJurisdiction(p.jurisdictionId).rule.kind === "none");
  const levyProps = properties.filter((p) => getJurisdiction(p.jurisdictionId).rule.kind !== "none");

  return (
    <>
      <PageHeader
        title="Levy returns"
        description="One return per area per quarter, worked out from your bookings. Open one to see the figures to enter on the council's platform."
      />

      {properties.length === 0 ? (
        <EmptyState
          title="No properties yet"
          body="Add a property and its bookings, and your returns appear here."
          action={<LinkButton href="/dashboard/properties/new">Add property</LinkButton>}
        />
      ) : groups.length === 0 ? (
        <EmptyState
          title="No returns due yet"
          body={
            levyProps.length
              ? `The levy in ${[...new Set(levyProps.map((p) => getJurisdiction(p.jurisdictionId).name))].join(" and ")} hasn't started yet. Your first return will appear here when it does.`
              : "None of your properties are in an area with a visitor levy yet. HostLedger will add returns as soon as a levy starts."
          }
          action={<LinkButton variant="secondary" href="/dashboard/deadlines">See upcoming deadlines</LinkButton>}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="ledger">
            <thead>
              <tr>
                <th>Return</th>
                <th>Status</th>
                <th>Submit by</th>
                <th className="num">Levy due</th>
                <th className="num">You pay</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => {
                const j = getJurisdiction(g.jurisdictionId);
                const st = groupStatus(g, today);
                return (
                  <tr key={`${g.jurisdictionId}-${g.period.key}`}>
                    <td>
                      <Link href={`/dashboard/returns/${g.jurisdictionId}/${g.period.key}`} className="font-semibold underline-offset-2 hover:underline">
                        {j.name}, {g.period.label}
                      </Link>
                      <div className="text-[0.8125rem] text-muted">
                        {g.returns.length} propert{g.returns.length === 1 ? "y" : "ies"},{" "}
                        {g.returns.reduce((s, r) => s + r.levyReturn.liableBookings, 0)} liable stays
                      </div>
                    </td>
                    <td>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </td>
                    <td className="whitespace-nowrap">
                      {g.period.submissionDue ? formatDate(g.period.submissionDue) : <span className="text-muted">To be confirmed</span>}
                    </td>
                    <td className="num">{formatGBP(g.levyDuePence)}</td>
                    <td className="num font-semibold">{formatGBP(g.payablePence)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {noLevyProps.length > 0 && groups.length > 0 && (
        <p className="mt-6 text-sm text-muted">
          {noLevyProps.map((p) => p.name).join(", ")} {noLevyProps.length === 1 ? "is" : "are"} in an area without a levy, so{" "}
          {noLevyProps.length === 1 ? "it doesn't" : "they don't"} need returns yet.
        </p>
      )}
    </>
  );
}
