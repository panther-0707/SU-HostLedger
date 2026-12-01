import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { FormMessage, PageHeader, Panel } from "@/components/ui";
import { PropertyForm } from "../property-form";

export const metadata: Metadata = { title: "Add a property" };

export default async function NewPropertyPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const user = await requireUser();
  const { welcome } = await searchParams;
  return (
    <>
      <PageHeader title="Add a property" />
      {welcome && (
        <div className="mb-6">
          <FormMessage tone="success">
            Welcome, {user.name.split(" ")[0]}. Start by adding a property. Then you can bring in its bookings.
          </FormMessage>
        </div>
      )}
      <Panel className="max-w-3xl p-6 sm:p-8">
        <PropertyForm />
      </Panel>
    </>
  );
}
