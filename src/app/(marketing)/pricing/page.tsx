import type { Metadata } from "next";
import { Check } from "lucide-react";
import { LinkButton, cx } from "@/components/ui";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pricing" };

const PLANS = [
  {
    name: "Calculator",
    price: "Free",
    per: "",
    blurb: "Work out the levy on a single booking, anywhere HostLedger covers.",
    features: ["Every UK levy area", "Shows the working, line by line", "No account needed"],
    cta: { label: "Open the calculator", href: "/calculator" },
  },
  {
    name: "Host",
    price: "£9",
    per: "per property a month",
    blurb: "Everything you need to stay on top of levies, registers and licences. £6 each from your sixth property.",
    features: [
      "Unlimited bookings",
      "Airbnb, Booking.com and email import",
      "Quarterly levy returns in the council's format",
      "CSV and PDF copies, kept for 5 years",
      "Register and licence reminders",
      "Deadlines in your own calendar",
    ],
    cta: { label: "Start 30-day free trial", href: "/signup" },
    featured: true,
  },
  {
    name: "Host + MTD",
    price: "£14",
    per: "per property a month",
    blurb: "Adds Making Tax Digital, for hosts whose income has reached the thresholds. £10 each from your sixth property.",
    features: ["Everything in Host", "Income and expenses by HMRC quarter", "Check when MTD applies to you", "Quarterly figures as CSV"],
    cta: { label: "Start 30-day free trial", href: "/signup" },
  },
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-14">
      <h1 className="text-[2.6rem] font-bold">Pricing</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-soft">
        Pay per property, so one flat costs one flat&apos;s worth. Every plan starts with 30 days free and no card.
      </p>

      <div className="mt-10 grid gap-6 lg:grid-cols-3">
        {PLANS.map((p) => (
          <section
            key={p.name}
            className={cx(
              "flex flex-col rounded-lg border bg-surface p-7",
              p.featured ? "border-2 border-ink shadow-[6px_6px_0_0_var(--color-ink)]" : "border-line",
            )}
          >
            <h2 className="text-xl font-bold">{p.name}</h2>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-display text-5xl font-bold">{p.price}</span>
              {p.per && <span className="text-sm text-muted">{p.per}</span>}
            </div>
            <p className="mt-3 text-ink-soft">{p.blurb}</p>
            <ul className="mt-6 flex flex-1 flex-col gap-2.5 text-[0.9375rem]">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-moss" aria-hidden />
                  {f}
                </li>
              ))}
            </ul>
            <LinkButton href={p.cta.href} variant={p.featured ? "primary" : "secondary"} className="mt-8">
              {p.cta.label}
            </LinkButton>
          </section>
        ))}
      </div>

      <section className="mt-14 grid gap-6 rounded-lg border border-line bg-surface p-7 md:grid-cols-[1fr_auto] md:items-center">
        <div>
          <h2 className="text-xl font-bold">Letting agents and accountants</h2>
          <p className="mt-2 max-w-2xl text-ink-soft">
            Managing returns for lots of hosts? Volume pricing starts from £5 per property a month, with every client in one place.
          </p>
        </div>
        <LinkButton href={site.contactEmail ? `mailto:${site.contactEmail}?subject=HostLedger%20for%20agents` : "/contact"} variant="secondary">
          Email us
        </LinkButton>
      </section>

      <p className="mt-8 text-sm text-muted">
        Prices exclude VAT. After the trial you can still view, download and file everything. A paid plan is needed to add new data.
      </p>
    </div>
  );
}
