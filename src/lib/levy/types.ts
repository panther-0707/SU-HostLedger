import type { ISODate } from "@/lib/dates";
import type { Pence } from "@/lib/money";

export type Nation = "scotland" | "wales" | "england" | "northern_ireland";

export type AccommodationType =
  | "self_catering"
  | "bed_and_breakfast"
  | "guest_house"
  | "hotel"
  | "hostel_private_room"
  | "hostel_shared_room"
  | "campsite_pitch"
  | "caravan_or_lodge";

export const ACCOMMODATION_TYPES: { id: AccommodationType; label: string }[] = [
  { id: "self_catering", label: "Self-catering / short-term let" },
  { id: "bed_and_breakfast", label: "Bed and breakfast" },
  { id: "guest_house", label: "Guest house" },
  { id: "hotel", label: "Hotel" },
  { id: "hostel_private_room", label: "Hostel (private room)" },
  { id: "hostel_shared_room", label: "Hostel (shared room / dorm)" },
  { id: "campsite_pitch", label: "Tent pitch" },
  { id: "caravan_or_lodge", label: "Caravan, lodge or chalet" },
];

/** A percentage of the accommodation charge (Scotland). */
export interface PercentageRule {
  kind: "percentage";
  /** 0.05 = 5% */
  rate: number;
  /** Only the first N consecutive nights of a booking are leviable. */
  maxConsecutiveNights: number | null;
  /** Share of the levy the provider keeps to cover admin, e.g. 0.02. null = not published yet. */
  providerRetention: number | null;
}

/** A flat amount per person per night (Wales). */
export interface PerPersonNightRule {
  kind: "per_person_night";
  higherRatePence: Pence;
  lowerRatePence: Pence;
  /** Accommodation types charged at the lower rate. */
  lowerRateTypes: AccommodationType[];
  /** Under-18s are not counted at the lower rate. */
  under18ExemptAtLowerRate: boolean;
  /** Bookings giving more than this many nights are not leviable at all. */
  maxBookingNights: number;
}

export interface NoLevyRule {
  kind: "none";
}

export type LevyRule = PercentageRule | PerPersonNightRule | NoLevyRule;

export interface FilingSchedule {
  frequency: "quarterly" | "quarterly_or_annual" | "none";
  /** Where returns are made. */
  platform: string;
  platformUrl: string;
  /** Whether the deadlines below come from the authority's published timetable. */
  deadlinesConfirmed: boolean;
  /** Day of the month after the quarter ends by which the return must be submitted. */
  submissionDayOfFollowingMonth?: number;
  /** Payment is due this many days after the quarter ends. */
  paymentDaysAfterQuarterEnd?: number;
}

export interface Registration {
  name: string;
  url: string;
  /** Deadline to be registered (null if not set yet). */
  deadline: ISODate | null;
  deadlineConfirmed: boolean;
  note: string;
}

export interface Jurisdiction {
  id: string;
  name: string;
  nation: Nation;
  authority: string;
  rule: LevyRule;
  /** First night that can be leviable. */
  liveFrom: ISODate | null;
  /** Only bookings made on or after this date are liable. */
  bookingsMadeFrom: ISODate | null;
  filing: FilingSchedule;
  registration: Registration | null;
  /** Plain-language summary shown to hosts. */
  summary: string;
  notes: string[];
  sources: { title: string; url: string }[];
  /** Last time the rules were checked against official sources. */
  lastChecked: ISODate;
  /** Some rows (e.g. retention or filing dates) are still unpublished. */
  hasUnconfirmedDetails: boolean;
}

export type BookingStatus = "confirmed" | "cancelled" | "no_show";

export interface BookingInput {
  checkIn: ISODate;
  checkOut: ISODate;
  /** Date the booking was made. Unknown dates are treated as liable (the safe assumption). */
  bookingDate?: ISODate | null;
  adults: number;
  children: number;
  /** Total accommodation charge for the stay, excluding extras and excluding any levy. */
  accommodationPence: Pence;
  /** Optional per-night prices. When given, the levy uses the real value of each leviable night. */
  nightlyPence?: Pence[] | null;
  /** A flat cleaning fee charged on every booking (included in the levy base). */
  cleaningFeePence?: Pence;
  /** Optional cleaning the guest could opt out of (excluded from the levy base). */
  cleaningOptional?: boolean;
  /** Meals, parking, extras: never part of the levy base. */
  extrasPence?: Pence;
  status: BookingStatus;
}

export interface PropertyContext {
  jurisdictionId: string;
  accommodationType: AccommodationType;
  vatRegistered: boolean;
  /** Whether the amounts entered include VAT (only matters when VAT registered). */
  pricesIncludeVat: boolean;
}

export type NotLiableReason =
  | "no_levy_in_area"
  | "cancelled"
  | "no_show"
  | "before_scheme_start"
  | "booked_before_trigger_date"
  | "long_stay_exempt";

export interface LevyResult {
  jurisdictionId: string;
  liable: boolean;
  notLiableReason?: NotLiableReason;
  levyPence: Pence;
  /** Nights the levy was charged on. */
  leviableNights: number;
  /** For per-person schemes: persons x nights. */
  personNights: number;
  /** The amount the percentage was applied to (VAT-exclusive). */
  basePence: Pence;
  /** Accommodation value of nights beyond the night cap (needed on Edinburgh returns). */
  beyondCapPence: Pence;
  /** Human-readable working, line by line. */
  working: string[];
  warnings: string[];
}
