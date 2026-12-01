"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BellRing,
  BookOpen,
  CreditCard,
  CalendarRange,
  FileCheck2,
  Home,
  Landmark,
  LayoutDashboard,
  Mail,
  Settings,
  Upload,
} from "lucide-react";
import { cx } from "@/components/ui";

const GROUPS = [
  {
    items: [{ href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true }],
  },
  {
    label: "Your lets",
    items: [
      { href: "/dashboard/properties", label: "Properties", icon: Home },
      { href: "/dashboard/bookings", label: "Bookings", icon: CalendarRange },
      { href: "/dashboard/import", label: "Import a CSV", icon: Upload },
      { href: "/dashboard/email", label: "Add from email", icon: Mail },
    ],
  },
  {
    label: "Tax and levy",
    items: [
      { href: "/dashboard/returns", label: "Levy returns", icon: FileCheck2 },
      { href: "/dashboard/deadlines", label: "Deadlines", icon: BellRing },
      { href: "/dashboard/mtd", label: "Making Tax Digital", icon: Landmark },
      { href: "/dashboard/rules", label: "Rules by area", icon: BookOpen },
    ],
  },
  {
    items: [
      { href: "/dashboard/billing", label: "Billing", icon: CreditCard },
      { href: "/dashboard/settings", label: "Settings", icon: Settings },
    ],
  },
];

export function DashboardNav({ alertCount, onNavigate }: { alertCount: number; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Dashboard" className="flex flex-col gap-5">
      {GROUPS.map((g, i) => (
        <div key={i}>
          {g.label && <div className="mb-1.5 px-3 text-xs font-semibold text-muted">{g.label}</div>}
          <ul className="flex flex-col gap-0.5">
            {g.items.map((item) => {
              const active =
                "exact" in item && item.exact ? pathname === item.href : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "flex items-center gap-3 rounded-md px-3 py-2 text-[0.9375rem] transition-colors",
                      active ? "bg-ink font-semibold text-white" : "text-ink-soft hover:bg-thistle-tint",
                    )}
                  >
                    <Icon className="size-[1.1rem] shrink-0" aria-hidden />
                    <span className="flex-1">{item.label}</span>
                    {item.href === "/dashboard/deadlines" && alertCount > 0 && (
                      <span
                        className={cx(
                          "rounded-sm px-1.5 text-xs font-bold tabular",
                          active ? "bg-white text-ink" : "bg-postbox text-white",
                        )}
                        aria-label={`${alertCount} need attention`}
                      >
                        {alertCount}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
