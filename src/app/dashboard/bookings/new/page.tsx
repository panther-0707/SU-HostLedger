import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { listProperties } from "@/lib/data/repo";
import { PageHeader } from "@/components/ui";
import { BookingForm } from "../booking-form";
import { emptyBooking } from "../booking-values";

export const metadata: Metadata = { title: "Add a booking" };

export default async function NewBookingPage({ searchParams }: { searchParams: Promise<{ property?: string }> }) {
  const user = await requireUser();
  const properties = listProperties(user.id);
  if (properties.length === 0) redirect("/dashboard/properties/new");
  const { property } = await searchParams;
  const initial = emptyBooking(properties.some((p) => p.id === property) ? property : properties.length === 1 ? properties[0].id : "");
  return (
    <>
      <PageHeader title="Add a booking" description="For direct, phone or repeat bookings that don't come through a platform export." />
      <BookingForm properties={properties} initial={initial} />
    </>
  );
}
