import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { listProperties } from "@/lib/data/repo";
import { aiEnabled } from "@/lib/parse-email/ai";
import { EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { EmailFlow } from "./email-flow";

export const metadata: Metadata = { title: "Add a booking from an email" };

export default async function EmailPage() {
  const user = await requireUser();
  const properties = listProperties(user.id);
  return (
    <>
      <PageHeader
        title="Add a booking from an email"
        description="Paste a booking confirmation from Airbnb, Booking.com or a guest, and HostLedger fills in the booking for you."
      />
      {properties.length === 0 ? (
        <EmptyState
          title="Add a property first"
          body="Bookings need a property so HostLedger knows which rules apply."
          action={<LinkButton href="/dashboard/properties/new">Add property</LinkButton>}
        />
      ) : (
        <EmailFlow properties={properties} aiOn={aiEnabled()} />
      )}
    </>
  );
}
