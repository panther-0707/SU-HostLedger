import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { penceToDecimal } from "@/lib/money";
import { PageHeader, Panel } from "@/components/ui";
import Link from "next/link";
import { DeleteAccountForm, PasswordForm, ProfileForm, RemindersForm } from "./settings-forms";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="Settings" />
      <div className="flex max-w-2xl flex-col gap-8">
        <Panel className="p-6">
          <h2 className="mb-5 text-xl font-bold">Profile</h2>
          <ProfileForm name={user.name} otherIncome={user.otherIncomePence ? penceToDecimal(user.otherIncomePence) : ""} />
        </Panel>
        <Panel className="p-6">
          <h2 className="mb-1 text-xl font-bold">Plan</h2>
          <p className="text-sm text-muted">
            See your trial, plan and payments in{" "}
            <Link href="/dashboard/billing" className="font-semibold text-thistle underline">
              Billing
            </Link>
            .
          </p>
        </Panel>
        <Panel className="p-6">
          <h2 className="mb-5 text-xl font-bold">Reminders</h2>
          <RemindersForm enabled={user.remindersEnabled} verified={Boolean(user.emailVerifiedAt)} />
        </Panel>
        <Panel className="p-6">
          <h2 className="mb-5 text-xl font-bold">Password</h2>
          <PasswordForm />
        </Panel>
        <section className="rounded-lg border border-postbox/30 p-6">
          <h2 className="mb-1 text-xl font-bold">Delete your account</h2>
          <p className="mb-5 text-sm text-muted">
            Removes your properties, bookings, expenses and return history for good. Download any returns you need first.
          </p>
          <DeleteAccountForm email={user.email} />
        </section>
      </div>
    </>
  );
}
