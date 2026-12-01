/**
 * Creates (or recreates) the demo account with realistic data.
 *
 *   npm run seed
 *
 * Sign in with demo@hostledger.app / demo-host-2027.
 */
import bcrypt from "bcryptjs";
import { addDays, todayUK, type ISODate } from "../src/lib/dates";
import {
  createExpense as createExpenseRaw,
  createProperty,
  createUser,
  deleteUser,
  findUserByEmail,
  importBookings,
  recordFiling,
  type BookingInput,
  type PropertyInput,
} from "../src/lib/data/repo";
import { returnDetail } from "../src/lib/services";
import type { Channel } from "../src/lib/import/csv";

export const DEMO_EMAIL = "demo@hostledger.app";
export const DEMO_PASSWORD = "demo-host-2027";

// Small deterministic random generator so the demo is the same every time.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = ["Ana", "Tom", "Priya", "Liam", "Sofia", "Kenji", "Aoife", "Marco", "Chloé", "Ewan", "Fatima", "Jonas", "Isla", "Mateo", "Grace", "Oskar", "Leila", "Callum", "Mei", "Nadia"];
const LAST = ["Ruiz", "Lee", "Shah", "Murphy", "Rossi", "Tanaka", "Byrne", "Bianchi", "Martin", "Fraser", "Khan", "Berg", "Reid", "García", "Okafor", "Nilsson", "Haddad", "Stewart", "Chen", "Novak"];

interface PropSpec {
  input: PropertyInput;
  baseNightPence: number;
  seasonal: (iso: ISODate) => number;
  cleaning: number;
  seed: number;
  breakfast?: boolean;
}

const edinburghSeason = (iso: ISODate) => {
  const m = Number(iso.slice(5, 7));
  if (m === 8) return 2.3; // Festival
  if (m === 12 && Number(iso.slice(8, 10)) >= 27) return 1.8; // Hogmanay
  if (m >= 6 && m <= 9) return 1.35;
  if (m <= 2 || m === 11) return 0.8;
  return 1;
};
const coastSeason = (iso: ISODate) => {
  const m = Number(iso.slice(5, 7));
  if (m === 7 || m === 8) return 1.7;
  if (m === 6 || m === 9) return 1.3;
  if (m <= 3 || m >= 11) return 0.75;
  return 1;
};
const citySeason = (iso: ISODate) => {
  const m = Number(iso.slice(5, 7));
  return m >= 6 && m <= 9 ? 1.2 : m <= 2 ? 0.85 : 1;
};

const SPECS: PropSpec[] = [
  {
    input: {
      name: "Leith Shore Flat",
      address: "14 The Shore, Leith",
      postcode: "EH6 6QW",
      jurisdictionId: "edinburgh",
      accommodationType: "self_catering",
      vatRegistered: false,
      pricesIncludeVat: false,
      licenceNumber: "EH-00123-F",
      licenceExpiry: "2027-02-20",
      registrationNumber: null,
    },
    baseNightPence: 11500,
    seasonal: edinburghSeason,
    cleaning: 4500,
    seed: 11,
  },
  {
    input: {
      name: "Old Town Studio",
      address: "3 Advocate's Close",
      postcode: "EH1 1ND",
      jurisdictionId: "edinburgh",
      accommodationType: "self_catering",
      vatRegistered: false,
      pricesIncludeVat: false,
      licenceNumber: "EH-00456-F",
      licenceExpiry: "2028-03-31",
      registrationNumber: null,
    },
    baseNightPence: 9500,
    seasonal: edinburghSeason,
    cleaning: 3500,
    seed: 22,
  },
  {
    input: {
      name: "West End Guest Room",
      address: "21 Kersland Street",
      postcode: "G12 8BS",
      jurisdictionId: "glasgow",
      accommodationType: "bed_and_breakfast",
      vatRegistered: false,
      pricesIncludeVat: false,
      licenceNumber: "GCC-STL-07781",
      licenceExpiry: "2028-09-30",
      registrationNumber: null,
    },
    baseNightPence: 7800,
    seasonal: citySeason,
    cleaning: 0,
    seed: 33,
    breakfast: true,
  },
  {
    input: {
      name: "Pontcanna Cottage",
      address: "8 Plasturton Gardens",
      postcode: "CF11 9HF",
      jurisdictionId: "cardiff",
      accommodationType: "self_catering",
      vatRegistered: false,
      pricesIncludeVat: false,
      licenceNumber: null,
      licenceExpiry: null,
      registrationNumber: null,
    },
    baseNightPence: 10500,
    seasonal: citySeason,
    cleaning: 4000,
    seed: 44,
  },
  {
    input: {
      name: "St Ives Harbour Cottage",
      address: "2 Wharf Road",
      postcode: "TR26 1LF",
      jurisdictionId: "england",
      accommodationType: "self_catering",
      vatRegistered: false,
      pricesIncludeVat: false,
      licenceNumber: null,
      licenceExpiry: null,
      registrationNumber: null,
    },
    baseNightPence: 14500,
    seasonal: coastSeason,
    cleaning: 6000,
    seed: 55,
  },
];

function reference(channel: Channel, r: () => number, n: number): string {
  const alnum = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  if (channel === "airbnb") return "HM" + Array.from({ length: 8 }, () => alnum[Math.floor(r() * alnum.length)]).join("");
  if (channel === "booking_com") return String(4_000_000_000 + Math.floor(r() * 999_999_999));
  return `DIR-${String(n).padStart(4, "0")}`;
}

function generateBookings(propertyId: string, spec: PropSpec, today: ISODate): BookingInput[] {
  const r = rng(spec.seed);
  const out: BookingInput[] = [];
  let cursor: ISODate = "2025-04-06";
  const end = addDays(today, 210);
  let n = 1;
  while (cursor < end) {
    cursor = addDays(cursor, Math.floor(r() * 4)); // gap between stays
    const long = r() < 0.08;
    const nights = long ? 6 + Math.floor(r() * 6) : 1 + Math.floor(r() * 5);
    const checkIn = cursor;
    const checkOut = addDays(checkIn, nights);
    cursor = checkOut;

    // Festival and summer bookings are made further ahead.
    const month = Number(checkIn.slice(5, 7));
    const lead = month === 8 ? 120 + Math.floor(r() * 300) : 5 + Math.floor(r() * 110);
    let bookingDate = addDays(checkIn, -lead);
    if (bookingDate > today) {
      // That booking hasn't been made yet; leave the dates free.
      continue;
    }
    if (bookingDate > checkIn) bookingDate = checkIn;

    const roll = r();
    const channel: Channel = roll < 0.55 ? "airbnb" : roll < 0.85 ? "booking_com" : "direct";
    const nightly: number[] = [];
    for (let i = 0; i < nights; i++) {
      const d = addDays(checkIn, i);
      const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
      const weekend = dow === 5 || dow === 6 ? 1.15 : 1;
      nightly.push(Math.round((spec.baseNightPence * spec.seasonal(d) * weekend) / 100) * 100);
    }
    const accommodation = nightly.reduce((a, b) => a + b, 0);
    const adults = 1 + Math.floor(r() * (spec.input.accommodationType === "bed_and_breakfast" ? 2 : 4));
    const children = spec.input.accommodationType === "bed_and_breakfast" ? 0 : r() < 0.25 ? 1 + Math.floor(r() * 2) : 0;
    const statusRoll = r();
    const isPast = checkIn < today;
    const status = statusRoll < 0.05 ? "cancelled" : statusRoll < 0.065 && isPast ? "no_show" : "confirmed";

    out.push({
      propertyId,
      channel,
      reference: reference(channel, r, n++),
      guestName: `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`,
      bookingDate,
      checkIn,
      checkOut,
      adults,
      children,
      accommodationPence: accommodation,
      cleaningFeePence: channel === "booking_com" ? 0 : spec.cleaning,
      cleaningOptional: false,
      extrasPence: spec.breakfast ? adults * nights * 900 : r() < 0.1 ? 2500 : 0,
      nightlyPence: r() < 0.5 ? nightly : null,
      status,
      source: "demo",
      notes: "",
    });
  }
  return out;
}

export function seedDemo(today = todayUK()): { userId: string; bookings: number } {
  // Never create expenses dated after today.
  const createExpense = (userId: string, e: Parameters<typeof createExpenseRaw>[1]) => {
    if (e.date <= today) createExpenseRaw(userId, e);
  };
  const existing = findUserByEmail(DEMO_EMAIL);
  if (existing) deleteUser(existing.id);

  const user = createUser({
    email: DEMO_EMAIL,
    name: "Alex Morgan",
    passwordHash: bcrypt.hashSync(DEMO_PASSWORD, 10),
  });

  let total = 0;
  const props = SPECS.map((spec) => {
    const p = createProperty(user.id, spec.input);
    const bookings = generateBookings(p.id, spec, today);
    total += bookings.length;
    importBookings(user.id, bookings);
    return p;
  });

  // Expenses across both tax years.
  const r = rng(99);
  for (let d: ISODate = "2025-04-10"; d <= today; d = addDays(d, 30)) {
    for (const p of props) {
      createExpense(user.id, { date: d, category: "cleaning", description: "Changeovers and laundry", amountPence: 18000 + Math.floor(r() * 9000), propertyId: p.id });
      createExpense(user.id, { date: addDays(d, 3), category: "utilities", description: "Energy, broadband and council tax", amountPence: 21000 + Math.floor(r() * 6000), propertyId: p.id });
      if (r() < 0.25) {
        createExpense(user.id, { date: addDays(d, 9), category: "repairs", description: "Repairs and maintenance", amountPence: 6000 + Math.floor(r() * 40000), propertyId: p.id });
      }
    }
    createExpense(user.id, { date: addDays(d, 5), category: "supplies", description: "Toiletries, tea and coffee", amountPence: 7000 + Math.floor(r() * 3000), propertyId: null });
  }
  createExpense(user.id, { date: "2026-05-02", category: "insurance", description: "Holiday let insurance, 5 properties", amountPence: 214000, propertyId: null });
  createExpense(user.id, { date: "2026-06-15", category: "professional_fees", description: "Accountant, 2025/26 return", amountPence: 66000, propertyId: null });

  // The first Edinburgh return has been submitted and paid.
  const q3 = returnDetail(user.id, "edinburgh", "2026-Q3", today);
  if (q3 && !q3.isOpen) {
    for (const ret of q3.returns) {
      const f = {
        propertyId: ret.property.id,
        jurisdictionId: "edinburgh",
        periodKey: "2026-Q3",
        levyDuePence: ret.levyReturn.levyDuePence,
        payablePence: ret.levyReturn.payablePence,
      };
      recordFiling(user.id, f, "filed", "EVL-2026Q3-" + ret.property.name.slice(0, 3).toUpperCase());
      recordFiling(user.id, f, "paid");
    }
  }

  return { userId: user.id, bookings: total };
}

// Run directly: `npm run seed`
if (process.argv[1]?.endsWith("seed.ts")) {
  const res = seedDemo();
  console.log(`Demo account ready with ${res.bookings} bookings.`);
  console.log(`Sign in with ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}
