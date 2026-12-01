import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { getBooking, listProperties } from "@/lib/data/repo";
import { formatDate } from "@/lib/dates";
import { PageHeader } from "@/components/ui";
import { BookingForm } from "../booking-form";
import { bookingToValues } from "../booking-values";
import { DeleteBookingButton } from "./delete-button";

export const metadata: Metadata = { title: "Booking" };

const SOURCE_LABEL = { manual: "added by hand", csv: "imported from a CSV", email: "added from an email", demo: "demo data" };

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const booking = getBooking(user.id, id);
  if (!booking) notFound();
  const properties = listProperties(user.id);
  return (
    <>
      <PageHeader
        title={booking.guestName ? `${booking.guestName}'s stay` : "Booking"}
        description={`Check-in ${formatDate(booking.checkIn, "long")}, ${SOURCE_LABEL[booking.source]}.`}
        actions={<DeleteBookingButton bookingId={booking.id} />}
      />
      <BookingForm bookingId={booking.id} properties={properties} initial={bookingToValues(booking)} />
    </>
  );
}
