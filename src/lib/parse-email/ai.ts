import "server-only";
import { isISODate, type ISODate } from "@/lib/dates";
import { parseBookingEmailWithRules, type EmailParseResult, type ParsedEmailBooking } from "./rules";

/**
 * Optional AI extraction. If ANTHROPIC_API_KEY is set, the email is sent to
 * Claude to pull out booking details; anything it can't find falls back to the
 * rule-based parser. Without a key, only the rules run, so the app works
 * offline and free.
 */

export function aiEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

const PROMPT = `Extract the booking details from this accommodation booking email.
Reply with only a JSON object with these keys (use null when the email doesn't say):
channel ("airbnb" | "booking_com" | "vrbo" | "direct" | "other"), reference, guestName,
bookingDate, checkIn, checkOut (all dates as YYYY-MM-DD), adults, children (integers),
accommodationGBP (price of the nights only, excluding cleaning, service fees, taxes and extras),
cleaningFeeGBP, totalGBP (numbers in pounds).
If a date has no year, assume the next occurrence on or after {TODAY}.`;

type AiJson = Partial<{
  channel: string;
  reference: string;
  guestName: string;
  bookingDate: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  accommodationGBP: number;
  cleaningFeeGBP: number;
  totalGBP: number;
}>;

const CHANNELS = new Set(["airbnb", "booking_com", "vrbo", "direct", "other"]);

function toPence(n: unknown): number | null {
  return typeof n === "number" && Number.isFinite(n) ? Math.round(n * 100) : null;
}
function toDate(s: unknown): ISODate | null {
  return typeof s === "string" && isISODate(s) ? s : null;
}
function toInt(n: unknown): number | null {
  return typeof n === "number" && Number.isInteger(n) && n >= 0 ? n : null;
}

export async function parseBookingEmail(raw: string, today: ISODate): Promise<EmailParseResult> {
  const rules = parseBookingEmailWithRules(raw, today);
  if (!aiEnabled()) return rules;

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY as string,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: process.env.HOSTLEDGER_AI_MODEL || "claude-haiku-5-5",
        max_tokens: 600,
        messages: [
          { role: "user", content: `${PROMPT.replace("{TODAY}", today)}\n\n<email>\n${raw.slice(0, 20000)}\n</email>` },
        ],
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`AI request failed with ${res.status}`);
    const data = (await res.json()) as { content?: { type: string; text?: string }[] };
    const text = data.content?.find((c) => c.type === "text")?.text ?? "";
    const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as AiJson;

    const ai: ParsedEmailBooking = {
      channel: json.channel && CHANNELS.has(json.channel) ? (json.channel as ParsedEmailBooking["channel"]) : null,
      reference: typeof json.reference === "string" ? json.reference : null,
      guestName: typeof json.guestName === "string" ? json.guestName : null,
      bookingDate: toDate(json.bookingDate),
      checkIn: toDate(json.checkIn),
      checkOut: toDate(json.checkOut),
      adults: toInt(json.adults),
      children: toInt(json.children),
      accommodationPence: toPence(json.accommodationGBP),
      cleaningFeePence: toPence(json.cleaningFeeGBP),
      totalPence: toPence(json.totalGBP),
    };

    const merged = { ...rules.booking };
    for (const key of Object.keys(ai) as (keyof ParsedEmailBooking)[]) {
      if (ai[key] !== null) (merged as Record<string, unknown>)[key] = ai[key];
    }
    const required: (keyof ParsedEmailBooking)[] = ["checkIn", "checkOut", "adults", "accommodationPence"];
    return {
      booking: merged,
      missing: required.filter((k) => merged[k] === null),
      notes: ["Read with AI. Check the details before saving."],
      source: "ai",
    };
  } catch {
    return { ...rules, notes: [...rules.notes, "AI reading wasn't available, so the built-in rules were used."] };
  }
}
