import type { ReactNode } from "react";
import Link from "next/link";
import { site } from "@/lib/site";

export const LEGAL_UPDATED = "1 December 2026";

/** Who is responsible for the service, in words that stay true before and after you form a company. */
export function Operator() {
  return <>{site.legalEntity ?? "HostLedger, run by an individual based in Edinburgh, Scotland"}</>;
}

export function ContactLine() {
  return site.contactEmail ? (
    <a href={`mailto:${site.contactEmail}`} className="font-semibold text-thistle underline">
      {site.contactEmail}
    </a>
  ) : (
    <Link href="/contact" className="font-semibold text-thistle underline">
      our contact form
    </Link>
  );
}

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-5 py-14">
      <h1 className="text-[2.4rem] font-bold">{title}</h1>
      <p className="mt-2 text-sm text-muted">Last updated {LEGAL_UPDATED}</p>
      <div className="mt-8 flex flex-col gap-4 text-[1.0625rem] leading-relaxed text-ink-soft [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-ink [&_ul]:ml-5 [&_ul]:list-disc [&_ul]:space-y-1.5">
        {children}
      </div>
    </div>
  );
}
