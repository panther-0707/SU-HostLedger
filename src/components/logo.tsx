import Link from "next/link";

/** A house roof over ledger lines. */
export function LogoMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect x="1" y="1" width="30" height="30" rx="7" fill="var(--color-ink)" />
      <path d="M7 15.5 16 8l9 7.5" fill="none" stroke="var(--color-thistle-tint)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 19.5h12M10 24h12" stroke="#b9a5dc" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 rounded-md" aria-label="HostLedger home">
      <LogoMark />
      <span className="font-display text-[1.2rem] font-bold tracking-tight">HostLedger</span>
    </Link>
  );
}
