import { getCurrentUser } from "@/lib/auth/session";
import { diffDays, todayUK } from "@/lib/dates";
import { getJurisdiction } from "@/lib/levy/jurisdictions";
import { penceToDecimal } from "@/lib/money";
import { returnDetail } from "@/lib/services";

function csvCell(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  // Quote everything that needs it, and neutralise spreadsheet formulas.
  const isNumber = /^-?\d+(\.\d+)?$/.test(s);
  const safe = !isNumber && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export async function GET(_req: Request, ctx: { params: Promise<{ jurisdiction: string; period: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in to download returns.", { status: 401 });
  const { jurisdiction, period } = await ctx.params;
  const group = returnDetail(user.id, jurisdiction, period, todayUK());
  if (!group) return new Response("Return not found.", { status: 404 });
  const j = getJurisdiction(jurisdiction);

  const rows: (string | number | null)[][] = [
    ["HostLedger levy return", `${j.name} ${group.period.label}`],
    ["Period", `${group.period.start} to ${group.period.end}`],
    ["Levy due", penceToDecimal(group.levyDuePence)],
    ["Retained by provider", penceToDecimal(group.levyDuePence - group.payablePence)],
    ["Payable", penceToDecimal(group.payablePence)],
    [],
    ["Monthly summary"],
    ["property", "month", "stays", "nights", "accommodation_revenue", "revenue_booked_before_trigger", "revenue_beyond_night_cap", "levy"],
  ];
  for (const { property, levyReturn } of group.returns) {
    for (const m of levyReturn.months) {
      rows.push([
        property.name,
        m.month,
        m.bookings,
        m.occupiedNights,
        penceToDecimal(m.accommodationRevenuePence),
        penceToDecimal(m.bookedBeforeTriggerRevenuePence),
        penceToDecimal(m.beyondCapRevenuePence),
        penceToDecimal(m.levyPence),
      ]);
    }
  }
  rows.push([], ["Stays"], [
    "property",
    "check_in",
    "check_out",
    "nights",
    "guest",
    "reference",
    "channel",
    "status",
    "booking_date",
    "adults",
    "children",
    "accommodation",
    "cleaning_fee",
    "levy_base",
    "leviable_nights",
    "person_nights",
    "levy",
    "not_liable_reason",
  ]);
  for (const { property, levyReturn } of group.returns) {
    for (const { booking: b, result } of levyReturn.lines) {
      rows.push([
        property.name,
        b.checkIn,
        b.checkOut,
        diffDays(b.checkIn, b.checkOut),
        b.guestName,
        b.reference,
        b.channel,
        b.status,
        b.bookingDate ?? "",
        b.adults,
        b.children,
        penceToDecimal(b.accommodationPence),
        penceToDecimal(b.cleaningFeePence ?? 0),
        penceToDecimal(result.basePence),
        result.leviableNights,
        result.personNights,
        penceToDecimal(result.levyPence),
        result.notLiableReason ?? "",
      ]);
    }
  }
  const body = rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="hostledger-${jurisdiction}-${period}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
