import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { listProperties } from "@/lib/data/repo";
import { EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { ImportFlow } from "./import-flow";

export const metadata: Metadata = { title: "Import bookings" };

export default async function ImportPage({ searchParams }: { searchParams: Promise<{ property?: string }> }) {
  const user = await requireUser();
  const properties = listProperties(user.id);
  const { property } = await searchParams;

  return (
    <>
      <PageHeader
        title="Import bookings"
        description="Upload an export from Airbnb or Booking.com. You'll see every row and its levy before anything is saved, and importing the same file twice updates bookings instead of duplicating them."
      />
      {properties.length === 0 ? (
        <EmptyState
          title="Add a property first"
          body="Imported bookings need a property so HostLedger knows which rules apply."
          action={<LinkButton href="/dashboard/properties/new">Add property</LinkButton>}
        />
      ) : (
        <ImportFlow
          properties={properties.map((p) => ({ id: p.id, name: p.name }))}
          initialProperty={properties.some((p) => p.id === property) ? property! : properties.length === 1 ? properties[0].id : ""}
        />
      )}
    </>
  );
}
