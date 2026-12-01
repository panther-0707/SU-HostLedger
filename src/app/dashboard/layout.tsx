import { LogOut } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { actionable } from "@/lib/compliance/calendar";
import { todayUK, formatDate } from "@/lib/dates";
import { complianceCalendar } from "@/lib/services";
import { accessFor } from "@/lib/billing/access";
import { Logo } from "@/components/logo";
import { logout } from "../(auth)/actions";
import { DashboardNav } from "./nav";
import { MobileMenu } from "./mobile-menu";
import { Banners } from "./banners";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const today = todayUK();
  const access = accessFor(user, today);
  const alertCount = actionable(complianceCalendar(user.id, today)).length;

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="no-print sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface px-3 py-5 lg:flex">
        <div className="px-3 pb-6">
          <Logo href="/dashboard" />
        </div>
        <div className="flex-1 overflow-y-auto">
          <DashboardNav alertCount={alertCount} />
        </div>
        <div className="mt-4 border-t border-line px-3 pt-4">
          <div className="truncate text-sm font-semibold">{user.name}</div>
          <div className="truncate text-[0.8125rem] text-muted">{user.email}</div>
          <form action={logout} className="mt-3">
            <button className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink" type="submit">
              <LogOut className="size-4" aria-hidden /> Sign out
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0">
        <Banners user={user} access={access} />
        <header className="no-print relative flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">
          <Logo href="/dashboard" />
          <MobileMenu alertCount={alertCount} />
        </header>
        <div className="no-print hidden justify-end px-10 pt-5 text-[0.8125rem] text-muted lg:flex">
          Today is {formatDate(today, "long")}
        </div>
        <main className="print-full mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-10 lg:py-6">{children}</main>
      </div>
    </div>
  );
}
