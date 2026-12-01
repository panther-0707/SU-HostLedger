import type { Metadata } from "next";
import Link from "next/link";
import { calculateLevy } from "@/lib/levy/engine";
import { describeRate, getJurisdiction, NATION_LABELS } from "@/lib/levy/jurisdictions";
import { REGULATION_UPDATES } from "@/lib/compliance/updates";
import { formatDate, todayUK } from "@/lib/dates";
import { formatGBP } from "@/lib/money";
import { LinkButton } from "@/components/ui";
import { WaitlistForm } from "./waitlist-form";

export const metadata: Metadata = {
  title: { absolute: "LevyNudge: the visitor levy, worked out for every booking" },
};

const EXAMPLE = {
  checkIn: "2027-08-09",
  checkOut: "2027-08-15",
  bookingDate: "2027-02-01",
  adults: 2,
  children: 0,
  accommodationPence: 60000,
  status: "confirmed" as const,
};

const PLACES = ["edinburgh", "glasgow", "aberdeen", "stirling", "west_dunbartonshire", "cardiff", "england"];

const FAQ = [
  {
    q: "Does LevyNudge submit the return for me?",
    a: "Not yet. It prepares every figure the council's platform asks for, in the same order, so submitting takes a few minutes. You mark it as submitted and paid, and LevyNudge keeps the record for five years.",
  },
  {
    q: "Which booking sites does it work with?",
    a: "Upload the reservations or earnings export from Airbnb or Booking.com, paste any booking confirmation email, or add direct bookings by hand. Importing the same file again updates bookings instead of duplicating them.",
  },
  {
    q: "What happens when a council changes its rules?",
    a: "Every rule links to its official source and shows when we last checked it. When a new levy is announced near your property, it appears on your deadlines page with the date it starts and which bookings it already covers.",
  },
  {
    q: "Is this tax advice?",
    a: "No. LevyNudge is software that keeps your records and applies the published rules. You stay responsible for your returns, and where a council hasn't published a detail yet, LevyNudge tells you rather than guessing.",
  },
  {
    q: "I only have one flat. Is it worth it?",
    a: "That's who it's built for. Big hotels have finance teams; a host with one Airbnb flat has the same quarterly return and the same penalties for getting it wrong.",
  },
];

/** Refresh the page hourly so "Live" / "Starts" labels stay right without a redeploy. */
export const revalidate = 3600;

const LEVY_STATUS_IDS = ["edinburgh", "glasgow", "cardiff", "aberdeen", "stirling", "west_dunbartonshire"] as const;

export default function LandingPage() {
  const today = todayUK();
  const levyStatus = LEVY_STATUS_IDS.map((id) => getJurisdiction(id))
    .filter((j) => j.liveFrom)
    .sort((a, b) => a.liveFrom!.localeCompare(b.liveFrom!));
  const results = PLACES.map((id) => {
    const j = getJurisdiction(id);
    const r = calculateLevy(EXAMPLE, {
      jurisdictionId: id,
      accommodationType: "self_catering",
      vatRegistered: false,
      pricesIncludeVat: false,
    });
    return { j, r };
  });
  const max = Math.max(...results.map((x) => x.r.levyPence));
  const upcoming = REGULATION_UPDATES.filter((u) => u.date >= "2027-01-01").sort((a, b) => a.date.localeCompare(b.date));

  return (
    <>
      {/* Hero */}
      <section className="mx-auto grid max-w-6xl gap-12 px-5 pb-16 pt-14 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:pt-20">
        <div>
          <h1 className="text-[2.6rem] font-bold leading-[1.05] sm:text-[3.4rem]">The visitor levy, worked out for every booking.</h1>
          <p className="mt-6 max-w-xl text-lg text-ink-soft">
            Edinburgh, Glasgow, Aberdeen and Cardiff each charge it differently, and more councils are joining. LevyNudge reads your Airbnb
            and Booking.com bookings, prepares each quarterly return, and reminds you before every register and licence
            deadline.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton href="/signup" size="lg">
              Start free for 30 days
            </LinkButton>
            <LinkButton href="/calculator" size="lg" variant="secondary">
              Work out one booking
            </LinkButton>
          </div>
          <p className="mt-4 text-sm text-muted">No card needed. Built for hosts with one to twenty properties.</p>
        </div>

        <figure className="rounded-lg border-2 border-ink bg-surface p-5 shadow-[6px_6px_0_0_var(--color-ink)] sm:p-7">
          <figcaption className="mb-4">
            <div className="font-display text-xl font-bold">Same stay, seven different answers</div>
            <p className="mt-1 text-sm text-muted">
              Six nights in August 2027 for two adults, £600 for the nights, booked in February. What the host owes:
            </p>
          </figcaption>
          <table className="ledger">
            <thead>
              <tr>
                <th>Where</th>
                <th className="hidden sm:table-cell">Rule</th>
                <th className="num">Levy</th>
              </tr>
            </thead>
            <tbody>
              {results.map(({ j, r }) => (
                <tr key={j.id}>
                  <td className="font-semibold">
                    {j.name}
                    <span className="block text-[0.75rem] font-normal text-muted sm:hidden">{describeRate(j)}</span>
                    {j.nation === "england" && <span className="block text-[0.75rem] font-normal text-muted">Register needed instead</span>}
                  </td>
                  <td className="hidden text-[0.875rem] text-ink-soft sm:table-cell">{describeRate(j)}</td>
                  <td className={`num font-display text-lg font-bold ${r.levyPence === max ? "text-thistle" : ""}`}>{formatGBP(r.levyPence)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-[0.8125rem] text-muted">Worked out live with the same engine LevyNudge uses for your returns.</p>
        </figure>
      </section>

      {/* 2027 timeline */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="max-w-2xl text-3xl font-bold">In 2027, the rules change almost every month</h2>
          <p className="mt-3 max-w-2xl text-ink-soft">
            Each change has its own start date, its own rates, and often applies to bookings you&apos;ve already taken. LevyNudge tracks them
            for the places you let.
          </p>
          <ol className="mt-10 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {upcoming.map((u) => (
              <li key={u.title} className="border-t-2 border-ink pt-3">
                <div className="font-display text-lg font-bold tabular">{formatDate(u.date)}</div>
                <div className="text-[0.8125rem] font-semibold text-thistle">{u.nations.length > 2 ? "Whole UK" : u.nations.map((n) => NATION_LABELS[n]).join(", ")}</div>
                <div className="mt-2 font-semibold">{u.title}</div>
                <p className="mt-1 text-sm text-ink-soft">{u.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-3xl font-bold">From bookings to a finished return</h2>
        <ol className="mt-10 grid gap-10 md:grid-cols-3">
          {[
            {
              t: "Add your property",
              b: "Enter the postcode and LevyNudge suggests the levy area, then lists the register and licence rules that apply there.",
            },
            {
              t: "Bring in your bookings",
              b: "Upload your Airbnb or Booking.com export, paste a confirmation email, or type in a direct booking. Each one shows its levy and how it was worked out.",
            },
            {
              t: "Submit with the figures ready",
              b: "Each quarter, open the return and copy the monthly totals into visitorlevy.scot or the Welsh Revenue Authority. Mark it submitted and paid.",
            },
          ].map((s, i) => (
            <li key={s.t} className="flex gap-4">
              <span className="font-display text-5xl font-bold leading-none text-thistle/40" aria-hidden>
                {i + 1}
              </span>
              <div>
                <h3 className="text-xl font-bold">{s.t}</h3>
                <p className="mt-2 text-ink-soft">{s.b}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Coverage */}
      <section className="bg-ink text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <h2 className="text-3xl font-bold">Covers the whole UK</h2>
            <p className="mt-3 text-white/75">
              Levies where they exist, and the registers and licences everywhere else. Plus your income and expenses grouped into tax quarters, worked out from
              the same bookings.
            </p>
            <ul className="mt-6 max-w-sm divide-y divide-white/15 border-y border-white/15 text-sm">
              {levyStatus.map((j) => {
                const live = j.liveFrom! <= today;
                return (
                  <li key={j.id} className="flex items-baseline justify-between gap-4 py-2">
                    <span className="font-semibold">{j.name}</span>
                    <span className={live ? "font-semibold text-white" : "text-white/70"}>
                      {live ? "Levy live now" : `Levy starts ${formatDate(j.liveFrom!, "long")}`}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-xs text-white/60">Elsewhere in Scotland, Wales and England there is no levy yet, so you get the registers and reminders until one is announced.</p>
          </div>
          <dl className="grid gap-6 sm:grid-cols-2">
            <div>
              <dt className="font-display text-lg font-bold">Scotland</dt>
              <dd className="mt-1 text-sm text-white/75">
                Levies in Edinburgh, Glasgow, Aberdeen, Stirling and West Dunbartonshire. Short-term let licence renewal reminders.
              </dd>
            </div>
            <div>
              <dt className="font-display text-lg font-bold">Wales</dt>
              <dd className="mt-1 text-sm text-white/75">
                The per-person levy in Cardiff, and the national visitor accommodation register every Welsh host must join.
              </dd>
            </div>
            <div>
              <dt className="font-display text-lg font-bold">England</dt>
              <dd className="mt-1 text-sm text-white/75">
                The new short-term let register, and mayoral levies as each one is announced.
              </dd>
            </div>
            <div>
              <dt className="font-display text-lg font-bold">Everywhere</dt>
              <dd className="mt-1 text-sm text-white/75">
                Tax figures: income and expenses by HMRC quarter, and a check on when Making Tax Digital applies to you.
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Pricing strip */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="flex flex-wrap items-end justify-between gap-6 border-b-2 border-ink pb-6">
          <div>
            <h2 className="text-3xl font-bold">£7 per property a month</h2>
            <p className="mt-2 max-w-xl text-ink-soft">
              That&apos;s £84 a year for each let, with the same price however many you have. Free
              for 30 days, and the calculator is always free.
            </p>
          </div>
          <LinkButton href="/pricing" variant="secondary">
            See pricing
          </LinkButton>
        </div>

        {/* FAQ */}
        <div className="mt-14 grid gap-10 lg:grid-cols-[1fr_1.6fr]">
          <h2 className="text-3xl font-bold">Questions hosts ask</h2>
          <div className="divide-y divide-line border-y border-line">
            {FAQ.map((f) => (
              <details key={f.q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {f.q}
                  <span className="text-xl text-thistle transition-transform group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="mt-2 text-ink-soft">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Waitlist */}
      <section className="border-t border-line bg-thistle-tint">
        <div className="mx-auto max-w-3xl px-5 py-14">
          <h2 className="text-2xl font-bold">Is your council next?</h2>
          <p className="mt-2 text-ink-soft">
            Leave your email and where you let, and we&apos;ll tell you when a levy or register is announced there. No spam, one email per
            change.
          </p>
          <div className="mt-6">
            <WaitlistForm />
          </div>
          <p className="mt-4 text-sm text-muted">
            Already letting?{" "}
            <Link href="/signup" className="font-semibold text-thistle underline">
              Create a free account
            </Link>{" "}
            and LevyNudge will track it for you.
          </p>
        </div>
      </section>
    </>
  );
}
