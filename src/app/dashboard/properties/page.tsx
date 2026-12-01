import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { countBookings, listProperties } from "@/lib/data/repo";
import { describeRate, getJurisdiction, NATION_LABELS } from "@/lib/levy/jurisdictions";
import { ACCOMMODATION_TYPES } from "@/lib/levy/types";
import { Badge, EmptyState, LinkButton, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Properties" };

export default async function PropertiesPage() {
  const user = await requireUser();
  const properties = listProperties(user.id);

  return (
    <>
      <PageHeader
        title="Properties"
        description="Each property's location decides which levy, register and licence rules apply."
        actions={
          properties.length > 0 && (
            <LinkButton href="/dashboard/properties/new">
              <Plus className="size-4" aria-hidden /> Add property
            </LinkButton>
          )
        }
      />
      {properties.length === 0 ? (
        <EmptyState
          title="Add your first property"
          body="Tell HostLedger where your let is and it will work out which rules apply to it."
          action={<LinkButton href="/dashboard/properties/new">Add property</LinkButton>}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="ledger">
            <thead>
              <tr>
                <th>Property</th>
                <th>Area</th>
                <th>Levy</th>
                <th>Licence or register</th>
                <th className="num">Bookings</th>
              </tr>
            </thead>
            <tbody>
              {properties.map((p) => {
                const j = getJurisdiction(p.jurisdictionId);
                const needsReg = Boolean(j.registration) && !p.registrationNumber;
                const needsLicence = j.nation === "scotland" && !p.licenceNumber;
                return (
                  <tr key={p.id}>
                    <td>
                      <Link href={`/dashboard/properties/${p.id}`} className="font-semibold text-ink underline-offset-2 hover:underline">
                        {p.name}
                      </Link>
                      <div className="text-[0.8125rem] text-muted">
                        {ACCOMMODATION_TYPES.find((t) => t.id === p.accommodationType)?.label}
                        {p.postcode && `, ${p.postcode}`}
                      </div>
                    </td>
                    <td>
                      {j.name}
                      <div className="text-[0.8125rem] text-muted">{NATION_LABELS[j.nation]}</div>
                    </td>
                    <td>{describeRate(j)}</td>
                    <td>
                      {needsReg ? (
                        <Badge tone="soon">Register needed</Badge>
                      ) : needsLicence ? (
                        <Badge tone="info">Add licence</Badge>
                      ) : p.licenceNumber || p.registrationNumber ? (
                        <span className="text-[0.875rem]">{p.licenceNumber ?? p.registrationNumber}</span>
                      ) : (
                        <span className="text-muted">Not needed</span>
                      )}
                    </td>
                    <td className="num">{countBookings(user.id, { propertyId: p.id })}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
