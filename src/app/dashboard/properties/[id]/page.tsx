import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { getProperty, listBookings } from "@/lib/data/repo";
import { todayUK } from "@/lib/dates";
import { getJurisdiction } from "@/lib/levy/jurisdictions";
import { formatGBP } from "@/lib/money";
import { levyFor } from "@/lib/services";
import { FormMessage, LinkButton, PageHeader, Panel, Stat } from "@/components/ui";
import { PropertyForm } from "../property-form";
import { DeletePropertyButton } from "./delete-button";

export const metadata: Metadata = { title: "Property" };

export default async function PropertyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; created?: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const { saved, created } = await searchParams;
  const property = getProperty(user.id, id);
  if (!property) notFound();

  const j = getJurisdiction(property.jurisdictionId);
  const bookings = listBookings(user.id, { propertyId: id, limit: 100_000 });
  const today = todayUK();
  const year = today.slice(0, 4);
  const thisYear = bookings.filter((b) => b.checkIn.startsWith(year) && b.status === "confirmed");
  const levyThisYear = thisYear.reduce((s, b) => s + (levyFor(b, property)?.levyPence ?? 0), 0);

  return (
    <>
      <PageHeader
        title={property.name}
        description={j.summary}
        actions={
          <>
            <LinkButton variant="secondary" href={`/dashboard/bookings?property=${id}`}>
              View bookings
            </LinkButton>
            <LinkButton href={`/dashboard/import?property=${id}`}>Import bookings</LinkButton>
          </>
        }
      />
      {(saved || created) && (
        <div className="mb-6">
          <FormMessage tone="success">
            {created ? (
              <>
                Property added. Next,{" "}
                <Link className="font-semibold underline" href={`/dashboard/import?property=${id}`}>
                  import its bookings
                </Link>{" "}
                or{" "}
                <Link className="font-semibold underline" href={`/dashboard/bookings/new?property=${id}`}>
                  add one by hand
                </Link>
                .
              </>
            ) : (
              "Changes saved."
            )}
          </FormMessage>
        </div>
      )}

      <div className="mb-10 grid gap-6 sm:grid-cols-3">
        <Stat label="Bookings recorded" value={bookings.length} />
        <Stat label={`Confirmed stays in ${year}`} value={thisYear.length} />
        <Stat label={`Levy on ${year} stays`} value={formatGBP(levyThisYear)} note={j.rule.kind === "none" ? "No levy in this area" : undefined} />
      </div>

      <Panel className="max-w-3xl p-6 sm:p-8">
        <PropertyForm property={property} />
      </Panel>

      <section className="mt-10 max-w-3xl rounded-lg border border-postbox/30 p-6">
        <h2 className="text-lg font-semibold">Delete this property</h2>
        <p className="mt-1 text-sm text-muted">
          This also deletes its {bookings.length} booking{bookings.length === 1 ? "" : "s"} and return history. It can&apos;t be undone.
        </p>
        <div className="mt-4">
          <DeletePropertyButton propertyId={property.id} name={property.name} />
        </div>
      </section>
    </>
  );
}
