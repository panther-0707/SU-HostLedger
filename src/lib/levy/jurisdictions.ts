import type { Jurisdiction, PerPersonNightRule } from "./types";

/**
 * The rules for every area HostLedger supports.
 *
 * Each entry links to its official source. When a council has not yet
 * published a detail (for example its filing timetable or the share providers
 * keep), the entry says so and `hasUnconfirmedDetails` is true, so the UI can
 * flag it instead of pretending to be certain.
 *
 * Rules last checked against official sources on 30 November 2026.
 */

const SCOTTISH_PLATFORM = {
  platform: "visitorlevy.scot",
  platformUrl: "https://visitorlevy.scot",
};

const WALES_REGISTRATION = {
  name: "Welsh Revenue Authority visitor accommodation register",
  url: "https://www.gov.wales/visitor-levy-accommodation-providers-steps",
  deadline: "2027-03-31",
  deadlineConfirmed: true,
  note: "Everyone who takes bookings for overnight stays in Wales must register by 31 March 2027, even where the council does not charge a levy.",
} as const;

const WALES_RULE: PerPersonNightRule = {
  kind: "per_person_night",
  higherRatePence: 130,
  lowerRatePence: 75,
  lowerRateTypes: ["hostel_shared_room", "campsite_pitch"],
  under18ExemptAtLowerRate: true,
  maxBookingNights: 31,
};

const WALES_SOURCES = [
  { title: "Visitor Levy: how much (GOV.WALES)", url: "https://www.gov.wales/visitor-levy-accommodation-providers-steps/how-much" },
  { title: "Visitor Levy technical guidance (GOV.WALES)", url: "https://www.gov.wales/visitor-levy-for-visitor-accommodation-providers-technical-guidance-html/print" },
];

export const JURISDICTIONS: Jurisdiction[] = [
  {
    id: "edinburgh",
    name: "Edinburgh",
    nation: "scotland",
    authority: "City of Edinburgh Council",
    rule: { kind: "percentage", rate: 0.05, maxConsecutiveNights: 5, providerRetention: 0.02 },
    liveFrom: "2026-07-24",
    bookingsMadeFrom: "2025-10-01",
    filing: {
      frequency: "quarterly",
      ...SCOTTISH_PLATFORM,
      deadlinesConfirmed: true,
      submissionDayOfFollowingMonth: 30,
      paymentDaysAfterQuarterEnd: 44,
    },
    registration: null,
    summary: "5% of the accommodation cost, on the first 5 consecutive nights of each booking. You keep 2% of the levy you owe.",
    notes: [
      "Charged on the VAT-exclusive accommodation price. Meals, parking, transport, laundry and optional extras are excluded.",
      "A mandatory flat cleaning fee is part of the accommodation cost; optional cleaning is not.",
      "Only bookings made (and paid in part or full) on or after 1 October 2025 are liable.",
      "The levy is due when the guest takes entry. Cancelled bookings and no-shows are left out of the return.",
      "Returns cover stays in each calendar quarter and are submitted by the 30th of the following month; payment is due about six weeks after the quarter ends.",
    ],
    sources: [
      { title: "Edinburgh Visitor Levy: information for accommodation providers", url: "https://www.edinburgh.gov.uk/visitorlevyinformation" },
      { title: "About the Edinburgh Visitor Levy", url: "https://www.edinburgh.gov.uk/visitor-levy-summary" },
    ],
    lastChecked: "2026-11-30",
    hasUnconfirmedDetails: false,
  },
  {
    id: "glasgow",
    name: "Glasgow",
    nation: "scotland",
    authority: "Glasgow City Council",
    rule: { kind: "percentage", rate: 0.05, maxConsecutiveNights: null, providerRetention: 0.015 },
    liveFrom: "2027-01-25",
    bookingsMadeFrom: "2026-04-01",
    filing: {
      frequency: "quarterly",
      ...SCOTTISH_PLATFORM,
      deadlinesConfirmed: false,
      submissionDayOfFollowingMonth: 30,
      paymentDaysAfterQuarterEnd: 44,
    },
    registration: null,
    summary: "5% of the accommodation cost for the full length of the stay (no night cap). You keep 1.5% of the levy you owe.",
    notes: [
      "Applies to advance bookings made from April 2026 for stays on or after 25 January 2027.",
      "Returns go through the same national platform as Edinburgh. Glasgow's own filing timetable is assumed to match Edinburgh's until the council confirms it.",
    ],
    sources: [
      { title: "VisitScotland: approved visitor levy schemes", url: "https://www.visitscotland.org/tourism-events-industry/visitor-levy" },
    ],
    lastChecked: "2026-11-30",
    hasUnconfirmedDetails: true,
  },
  {
    id: "aberdeen",
    name: "Aberdeen",
    nation: "scotland",
    authority: "Aberdeen City Council",
    rule: { kind: "percentage", rate: 0.07, maxConsecutiveNights: null, providerRetention: null },
    liveFrom: "2027-04-01",
    bookingsMadeFrom: "2026-10-01",
    filing: {
      frequency: "quarterly",
      ...SCOTTISH_PLATFORM,
      deadlinesConfirmed: false,
      submissionDayOfFollowingMonth: 30,
      paymentDaysAfterQuarterEnd: 44,
    },
    registration: null,
    summary: "7% of the accommodation cost for the full length of the stay, from 1 April 2027.",
    notes: [
      "Applies to bookings made from 1 October 2026 for stays on or after 1 April 2027.",
      "Providers keep a percentage of the levy, but the council has not published the figure yet, so HostLedger shows the full amount as payable.",
    ],
    sources: [
      { title: "VisitScotland: approved visitor levy schemes", url: "https://www.visitscotland.org/tourism-events-industry/visitor-levy" },
      { title: "Aberdeen City Council: Visitor Levy given go-ahead", url: "https://www.aberdeencity.gov.uk/news/visitor-levy-given-go-ahead-to-boost-tourism" },
    ],
    lastChecked: "2026-11-30",
    hasUnconfirmedDetails: true,
  },
  {
    id: "stirling",
    name: "Stirling",
    nation: "scotland",
    authority: "Stirling Council",
    rule: { kind: "percentage", rate: 0.03, maxConsecutiveNights: null, providerRetention: null },
    liveFrom: "2027-06-14",
    bookingsMadeFrom: "2027-01-01",
    filing: {
      frequency: "quarterly",
      ...SCOTTISH_PLATFORM,
      deadlinesConfirmed: false,
      submissionDayOfFollowingMonth: 30,
      paymentDaysAfterQuarterEnd: 44,
    },
    registration: null,
    summary: "3% of the accommodation cost, from 14 June 2027.",
    notes: [
      "Applies to advance bookings made from 1 January 2027 for stays on or after 14 June 2027.",
      "Stays longer than 7 nights are charged in full; visitors can then claim a refund from the council for nights beyond the seventh.",
    ],
    sources: [
      { title: "VisitScotland: approved visitor levy schemes", url: "https://www.visitscotland.org/tourism-events-industry/visitor-levy" },
    ],
    lastChecked: "2026-11-30",
    hasUnconfirmedDetails: true,
  },
  {
    id: "west_dunbartonshire",
    name: "West Dunbartonshire",
    nation: "scotland",
    authority: "West Dunbartonshire Council",
    rule: { kind: "percentage", rate: 0.05, maxConsecutiveNights: null, providerRetention: 0.015 },
    liveFrom: "2027-07-01",
    bookingsMadeFrom: "2026-10-01",
    filing: {
      frequency: "quarterly",
      ...SCOTTISH_PLATFORM,
      deadlinesConfirmed: false,
      submissionDayOfFollowingMonth: 30,
      paymentDaysAfterQuarterEnd: 44,
    },
    registration: null,
    summary: "5% of the accommodation cost for the full stay, from 1 July 2027. You keep 1.5%.",
    notes: ["Applies to bookings made, and paid in part or full, from 1 October 2026 for stays on or after 1 July 2027."],
    sources: [
      { title: "VisitScotland: approved visitor levy schemes", url: "https://www.visitscotland.org/tourism-events-industry/visitor-levy" },
    ],
    lastChecked: "2026-11-30",
    hasUnconfirmedDetails: true,
  },
  {
    id: "scotland_other",
    name: "Elsewhere in Scotland",
    nation: "scotland",
    authority: "Your local council",
    rule: { kind: "none" },
    liveFrom: null,
    bookingsMadeFrom: null,
    filing: { frequency: "none", platform: "", platformUrl: "", deadlinesConfirmed: true },
    registration: null,
    summary: "No visitor levy has been approved in your council area yet. You still need a short-term let licence.",
    notes: [
      "Councils can introduce a levy after consulting locally. HostLedger watches for new schemes and will alert you.",
      "Short-term lets in Scotland need a licence from the council; keep your licence number and expiry date up to date.",
    ],
    sources: [
      { title: "VisitScotland: visitor levy", url: "https://www.visitscotland.org/tourism-events-industry/visitor-levy" },
    ],
    lastChecked: "2026-11-30",
    hasUnconfirmedDetails: false,
  },
  {
    id: "cardiff",
    name: "Cardiff",
    nation: "wales",
    authority: "Welsh Revenue Authority (for Cardiff Council)",
    rule: WALES_RULE,
    liveFrom: "2027-04-01",
    bookingsMadeFrom: "2026-09-28",
    filing: {
      frequency: "quarterly_or_annual",
      platform: "Welsh Revenue Authority",
      platformUrl: "https://www.gov.wales/VisitorLevy",
      deadlinesConfirmed: false,
    },
    registration: WALES_REGISTRATION,
    summary: "£1.30 per person per night (75p for adults in shared hostel rooms and tent pitches), from 1 April 2027.",
    notes: [
      "Applies to bookings made from 28 September 2026 for stays from 1 April 2027, and to extra nights or guests added to existing bookings.",
      "Bookings of more than 31 nights are not leviable.",
      "Under-18s don't count at the 75p rate; at the £1.30 rate everyone counts, including children.",
      "Returns go to the Welsh Revenue Authority, yearly or quarterly depending on how much you expect to owe. The WRA has not published exact return dates yet.",
    ],
    sources: WALES_SOURCES,
    lastChecked: "2026-11-30",
    hasUnconfirmedDetails: true,
  },
  {
    id: "wales_other",
    name: "Elsewhere in Wales",
    nation: "wales",
    authority: "Welsh Revenue Authority",
    rule: { kind: "none" },
    liveFrom: null,
    bookingsMadeFrom: null,
    filing: { frequency: "none", platform: "", platformUrl: "", deadlinesConfirmed: true },
    registration: WALES_REGISTRATION,
    summary: "No levy in your council area yet, but you must join the Welsh visitor accommodation register by 31 March 2027.",
    notes: [
      "Welsh councils can start a levy on 1 April or 1 October each year, with 12 months' notice. HostLedger will alert you.",
    ],
    sources: WALES_SOURCES,
    lastChecked: "2026-11-30",
    hasUnconfirmedDetails: false,
  },
  {
    id: "england",
    name: "England",
    nation: "england",
    authority: "Department for Culture, Media and Sport",
    rule: { kind: "none" },
    liveFrom: null,
    bookingsMadeFrom: null,
    filing: { frequency: "none", platform: "", platformUrl: "", deadlinesConfirmed: true },
    registration: {
      name: "England short-term lets register",
      url: "https://www.gov.uk/guidance/letting-out-a-self-catering-holiday-home-in-england-rules-and-regulations",
      deadline: "2027-03-31",
      deadlineConfirmed: false,
      note: "The government expects the national register of short-term and holiday lets to be running by March 2027. Self-catering hosts will need a registration number before advertising.",
    },
    summary: "No visitor levy yet. A national short-term let register is expected by March 2027, and mayors are getting powers to add overnight levies.",
    notes: [
      "The Overnight Visitor Levy Bill will let mayoral and foundation strategic authorities introduce a levy. HostLedger will add each one as it's announced.",
      "Manchester and Liverpool hotels already pay a charge through business improvement districts; that isn't covered here.",
    ],
    sources: [
      { title: "GOV.UK: letting out a self-catering holiday home in England", url: "https://www.gov.uk/guidance/letting-out-a-self-catering-holiday-home-in-england-rules-and-regulations" },
      { title: "GOV.UK: Overnight visitor levy in England consultation", url: "https://www.gov.uk/government/consultations/overnight-visitor-levy-in-england" },
    ],
    lastChecked: "2026-11-30",
    hasUnconfirmedDetails: true,
  },
  {
    id: "northern_ireland",
    name: "Northern Ireland",
    nation: "northern_ireland",
    authority: "Tourism NI",
    rule: { kind: "none" },
    liveFrom: null,
    bookingsMadeFrom: null,
    filing: { frequency: "none", platform: "", platformUrl: "", deadlinesConfirmed: true },
    registration: null,
    summary: "No visitor levy. Tourist accommodation needs certification from Tourism NI.",
    notes: [],
    sources: [{ title: "Tourism NI", url: "https://www.tourismni.com" }],
    lastChecked: "2026-11-30",
    hasUnconfirmedDetails: false,
  },
];

const BY_ID = new Map(JURISDICTIONS.map((j) => [j.id, j]));

export function getJurisdiction(id: string): Jurisdiction {
  const j = BY_ID.get(id);
  if (!j) throw new Error(`Unknown jurisdiction: ${id}`);
  return j;
}

export function findJurisdiction(id: string | null | undefined): Jurisdiction | undefined {
  return id ? BY_ID.get(id) : undefined;
}

export const LEVY_JURISDICTIONS = JURISDICTIONS.filter((j) => j.rule.kind !== "none");

export const NATION_LABELS: Record<Jurisdiction["nation"], string> = {
  scotland: "Scotland",
  wales: "Wales",
  england: "England",
  northern_ireland: "Northern Ireland",
};

export function describeRate(j: Jurisdiction): string {
  const r = j.rule;
  if (r.kind === "percentage") {
    const pct = `${+(r.rate * 100).toFixed(2)}%`;
    return r.maxConsecutiveNights ? `${pct}, first ${r.maxConsecutiveNights} nights` : `${pct}, every night`;
  }
  if (r.kind === "per_person_night") {
    return `£${(r.higherRatePence / 100).toFixed(2)} per person per night`;
  }
  return "No levy";
}
