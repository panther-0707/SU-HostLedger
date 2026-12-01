import Link from "next/link";
import type { User } from "@/lib/data/repo";
import type { Access } from "@/lib/billing/access";
import { resendVerification } from "./settings/actions";

/** Slim notices above every dashboard page: verify your email, trial running out, payment failed. */
export function Banners({ user, access }: { user: User; access: Access }) {
  const notices: React.ReactNode[] = [];

  if (!user.emailVerifiedAt) {
    notices.push(
      <form key="verify" action={resendVerification} className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>Confirm your email so we can send deadline reminders and password resets. Check your inbox, and your junk folder if it isn&apos;t there.</span>
        <button type="submit" className="font-semibold underline underline-offset-2">
          Send it again
        </button>
      </form>,
    );
  }
  if (access.state === "trial" && access.trialDaysLeft <= 7) {
    notices.push(
      <span key="trial">
        Your free trial ends in {access.trialDaysLeft} day{access.trialDaysLeft === 1 ? "" : "s"}.{" "}
        <Link href="/dashboard/billing" className="font-semibold underline underline-offset-2">
          Choose a plan
        </Link>
      </span>,
    );
  }
  if (access.state === "expired") {
    notices.push(
      <span key="expired">
        Your free trial has ended, so adding new data is switched off.{" "}
        <Link href="/dashboard/billing" className="font-semibold underline underline-offset-2">
          Choose a plan
        </Link>{" "}
        to carry on. You can still view, download and file everything.
      </span>,
    );
  }
  if (access.state === "past_due") {
    notices.push(
      <span key="due">
        Your last payment failed.{" "}
        <Link href="/dashboard/billing" className="font-semibold underline underline-offset-2">
          Update your card
        </Link>
        .
      </span>,
    );
  }
  if (!notices.length) return null;
  return (
    <div className="no-print flex flex-col gap-px bg-line">
      {notices.map((n, i) => (
        <div key={i} className="bg-amber-tint px-4 py-2 text-sm text-ink sm:px-6 lg:px-10">
          {n}
        </div>
      ))}
    </div>
  );
}
