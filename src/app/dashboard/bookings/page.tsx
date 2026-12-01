import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Upload } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { countBookings, listBookings, listProperties, type BookingFilter } from "@/lib/data/repo";
import { diffDays, formatDate } from "@/lib/dates";
import { CHANNEL_LABELS, type Channel } from "@/lib/import/csv";
import { NOT_LIABLE_LABELS } from "@/lib/levy/engine";
import { formatGBP } from "@/lib/money";
import { levyFor } from "@/lib/services";
import type { BookingStatus } from "@/lib/levy/types";
import { Badge, buttonClass, EmptyState, FormMessage, Input, LinkButton, PageHeader, Select } from "@/components/ui";

export const metadata: Metadata = { title: "Bookings" };

const PAGE_SIZE = 50;

type Search = { property?: string; status?: string; channel?: string; q?: string; page?: string; saved?: string; deleted?: string };

export default async function BookingsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const properties = listProperties(user.id);
  const byId = new Map(properties.map((p) => [p.id, p]));

  const filter: BookingFilter = {
    propertyId: sp.property && byId.has(sp.property) ? sp.property : undefined,
    status: ["confirmed", "cancelled", "no_show"].includes(sp.status ?? "") ? (sp.status as BookingStatus) : undefined,
    channel: sp.channel && sp.channel in CHANNEL_LABELS ? (sp.channel as Channel) : undefined,
    q: sp.q?.trim() || undefined,
  };
  const page = Math.max(1, Number(sp.page) || 1);
  const total = countBookings(user.id, filter);
  const bookings = listBookings(user.id, { ...filter, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const qs = (o: Partial<Search>) => {
    const p = new URLSearchParams();
    const merged = { property: filter.propertyId, status: filter.status, channel: filter.channel, q: filter.q, ...o };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, String(v));
    const s = p.toString();
    return s ? `?${s}` : "";
  };

  if (properties.length === 0) {
    return (
      <>
        <PageHeader title="Bookings" />
        <EmptyState
          title="Add a property first"
          body="Bookings belong to a property, because the property's location decides the levy."
          action={<LinkButton href="/dashboard/properties/new">Add property</LinkButton>}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Bookings"
        description="Every stay, with the levy it carries. Cancellations and no-shows stay on record but aren't levied."
        actions={
          <>
            <LinkButton variant="secondary" href={`/dashboard/import${filter.propertyId ? `?property=${filter.propertyId}` : ""}`}>
              <Upload className="size-4" aria-hidden /> Import CSV
            </LinkButton>
            <LinkButton href={`/dashboard/bookings/new${filter.propertyId ? `?property=${filter.propertyId}` : ""}`}>
              <Plus className="size-4" aria-hidden /> Add booking
            </LinkButton>
          </>
        }
      />
      {sp.saved && (
        <div className="mb-5">
          <FormMessage tone="success">Booking saved.</FormMessage>
        </div>
      )}
      {sp.deleted && (
        <div className="mb-5">
          <FormMessage tone="success">Booking deleted.</FormMessage>
        </div>
      )}

      <form className="mb-5 flex flex-wrap items-end gap-3" role="search">
        <div className="w-full sm:w-56">
          <label htmlFor="f-property" className="mb-1 block text-sm font-semibold">Property</label>
          <Select id="f-property" name="property" defaultValue={filter.propertyId ?? ""}>
            <option value="">All properties</option>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </Select>
        </div>
        <div className="w-[calc(50%-0.375rem)] sm:w-40">
          <label htmlFor="f-status" className="mb-1 block text-sm font-semibold">Status</label>
          <Select id="f-status" name="status" defaultValue={filter.status ?? ""}>
            <option value="">Any</option>
            <option value="confirmed">Confirmed</option>
            <option value="cancelled">Cancelled</option>
            <option value="no_show">No-show</option>
          </Select>
        </div>
        <div className="w-[calc(50%-0.375rem)] sm:w-40">
          <label htmlFor="f-channel" className="mb-1 block text-sm font-semibold">Channel</label>
          <Select id="f-channel" name="channel" defaultValue={filter.channel ?? ""}>
            <option value="">Any</option>
            {Object.entries(CHANNEL_LABELS).map(([id, l]) => (
              <option key={id} value={id}>{l}</option>
            ))}
          </Select>
        </div>
        <div className="w-full sm:w-56">
          <label htmlFor="f-q" className="mb-1 block text-sm font-semibold">Guest or reference</label>
          <Input id="f-q" name="q" defaultValue={filter.q} />
        </div>
        <button className={buttonClass("secondary")} type="submit">Filter</button>
        {(filter.propertyId || filter.status || filter.channel || filter.q) && (
          <Link href="/dashboard/bookings" className="pb-2 text-sm font-semibold text-thistle underline">
            Clear
          </Link>
        )}
      </form>

      {bookings.length === 0 ? (
        <EmptyState
          title={total === 0 && !filter.q && !filter.status && !filter.channel ? "No bookings yet" : "No bookings match"}
          body="Import a CSV from Airbnb or Booking.com, forward a confirmation email, or add a booking by hand."
          action={<LinkButton href="/dashboard/import">Import bookings</LinkButton>}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface">
          <table className="ledger">
            <thead>
              <tr>
                <th>Stay</th>
                <th>Guest</th>
                <th>Property</th>
                <th>Channel</th>
                <th className="num">Accommodation</th>
                <th className="num">Levy</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => {
                const p = byId.get(b.propertyId)!;
                const levy = levyFor(b, p);
                const nights = diffDays(b.checkIn, b.checkOut);
                return (
                  <tr key={b.id}>
                    <td className="whitespace-nowrap">
                      <Link href={`/dashboard/bookings/${b.id}`} className="font-semibold underline-offset-2 hover:underline">
                        {formatDate(b.checkIn)}
                      </Link>
                      <div className="text-[0.8125rem] text-muted">
                        {nights} night{nights === 1 ? "" : "s"}, {b.adults + b.children} guest{b.adults + b.children === 1 ? "" : "s"}
                      </div>
                    </td>
                    <td>
                      {b.guestName ?? <span className="text-muted">Not recorded</span>}
                      {b.reference && <div className="text-[0.8125rem] text-muted">{b.reference}</div>}
                    </td>
                    <td>{p.name}</td>
                    <td>
                      {CHANNEL_LABELS[b.channel]}
                      {b.status !== "confirmed" && (
                        <div className="mt-1">
                          <Badge tone="neutral">{b.status === "cancelled" ? "Cancelled" : "No-show"}</Badge>
                        </div>
                      )}
                    </td>
                    <td className="num">{formatGBP(b.accommodationPence + (b.cleaningOptional ? 0 : b.cleaningFeePence))}</td>
                    <td className="num">
                      {levy?.liable ? (
                        <span className="font-semibold">{formatGBP(levy.levyPence)}</span>
                      ) : (
                        <span className="text-[0.8125rem] text-muted" title={levy?.notLiableReason ? NOT_LIABLE_LABELS[levy.notLiableReason] : undefined}>
                          {levy?.notLiableReason === "no_levy_in_area" ? "No levy" : "Not liable"}
                        </span>
                      )}
                      {levy && levy.warnings.length > 0 && (
                        <div className="text-[0.75rem] text-amber" title={levy.warnings.join("\n")}>Check</div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav className="mt-5 flex items-center justify-between text-sm" aria-label="Pages">
          <span className="text-muted">
            {total} bookings, page {page} of {pages}
          </span>
          <div className="flex gap-2">
            {page > 1 && <LinkButton variant="secondary" size="sm" href={`/dashboard/bookings${qs({ page: String(page - 1) })}`}>Previous</LinkButton>}
            {page < pages && <LinkButton variant="secondary" size="sm" href={`/dashboard/bookings${qs({ page: String(page + 1) })}`}>Next</LinkButton>}
          </div>
        </nav>
      )}
    </>
  );
}
