"use client";

import { useState } from "react";
import { Menu, X } from "lucide-react";
import { DashboardNav } from "./nav";

export function MobileMenu({ alertCount }: { alertCount: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="inline-flex size-10 items-center justify-center rounded-md border border-line-strong bg-surface"
        aria-expanded={open}
        aria-controls="mobile-nav"
        onClick={() => setOpen((o) => !o)}
      >
        {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
        <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
      </button>
      {open && (
        <div id="mobile-nav" className="absolute inset-x-0 top-full z-30 border-b border-line bg-surface p-4 shadow-lg">
          <DashboardNav alertCount={alertCount} onNavigate={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}
