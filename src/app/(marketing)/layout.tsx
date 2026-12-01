import Link from "next/link";
import { Logo } from "@/components/logo";
import { LinkButton } from "@/components/ui";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <Logo />
          <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
            <Link href="/calculator" className="hidden rounded-md px-3 py-2 text-[0.9375rem] font-semibold text-ink-soft hover:bg-thistle-tint sm:block">
              Levy calculator
            </Link>
            <Link href="/pricing" className="hidden rounded-md px-3 py-2 text-[0.9375rem] font-semibold text-ink-soft hover:bg-thistle-tint sm:block">
              Pricing
            </Link>
            <Link href="/login" className="rounded-md px-3 py-2 text-[0.9375rem] font-semibold text-ink-soft hover:bg-thistle-tint">
              Sign in
            </Link>
            <LinkButton href="/signup" size="sm">
              Start free
            </LinkButton>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 text-sm sm:grid-cols-[1fr_auto]">
          <div className="max-w-xl">
            <Logo />
            <p className="mt-3 text-muted">
              HostLedger is software that helps you keep records and prepare returns. It isn&apos;t tax or legal advice, and you&apos;re
              responsible for what you submit. Rules are checked against official council and government sources.
            </p>
          </div>
          <nav aria-label="Footer" className="flex flex-col gap-2">
            <Link href="/calculator" className="text-ink-soft hover:text-ink">
              Levy calculator
            </Link>
            <Link href="/pricing" className="text-ink-soft hover:text-ink">
              Pricing
            </Link>
            <Link href="/login" className="text-ink-soft hover:text-ink">
              Sign in
            </Link>
            <Link href="/contact" className="text-ink-soft hover:text-ink">
              Contact
            </Link>
            <Link href="/privacy" className="text-ink-soft hover:text-ink">
              Privacy
            </Link>
            <Link href="/terms" className="text-ink-soft hover:text-ink">
              Terms
            </Link>
          </nav>
        </div>
        <div className="border-t border-line py-4 text-center text-[0.8125rem] text-muted">
          Built in Edinburgh. © {new Date().getFullYear()} HostLedger.
        </div>
      </footer>
    </div>
  );
}
