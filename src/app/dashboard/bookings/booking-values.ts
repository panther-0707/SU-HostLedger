import type { BookingStatus } from "@/lib/levy/types";
import { penceToDecimal } from "@/lib/money";
import type { Booking } from "@/lib/data/repo";

export interface BookingFormValues {
  propertyId: string;
  channel: string;
  reference: string;
  guestName: string;
  bookingDate: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  accommodation: string;
  cleaningFee: string;
  cleaningOptional: boolean;
  extras: string;
  nightly: string;
  status: BookingStatus;
  notes: string;
  source?: string;
}

export const emptyBooking = (propertyId = ""): BookingFormValues => ({
  propertyId,
  channel: "direct",
  reference: "",
  guestName: "",
  bookingDate: "",
  checkIn: "",
  checkOut: "",
  adults: 2,
  children: 0,
  accommodation: "",
  cleaningFee: "",
  cleaningOptional: false,
  extras: "",
  nightly: "",
  status: "confirmed",
  notes: "",
});

export function toMoneyInput(pence: number | null | undefined): string {
  return pence ? penceToDecimal(pence) : "";
}

export function bookingToValues(b: Booking): BookingFormValues {
  return {
    propertyId: b.propertyId,
    channel: b.channel,
    reference: b.reference ?? "",
    guestName: b.guestName ?? "",
    bookingDate: b.bookingDate ?? "",
    checkIn: b.checkIn,
    checkOut: b.checkOut,
    adults: b.adults,
    children: b.children,
    accommodation: toMoneyInput(b.accommodationPence),
    cleaningFee: toMoneyInput(b.cleaningFeePence),
    cleaningOptional: b.cleaningOptional,
    extras: toMoneyInput(b.extrasPence),
    nightly: b.nightlyPence ? b.nightlyPence.map(penceToDecimal).join(", ") : "",
    status: b.status,
    notes: b.notes,
    source: b.source,
  };
}
