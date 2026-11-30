/** All money is stored as integer pence to avoid floating-point drift. */

export type Pence = number;

const GBP = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });

export function formatGBP(pence: Pence): string {
  return GBP.format(pence / 100);
}

/** "£1,234.50", "1234.5", "GBP 245.00", "245.00 GBP" -> pence. Returns null if no number found. */
export function parseMoney(input: string | number | null | undefined): Pence | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") return Number.isFinite(input) ? Math.round(input * 100) : null;
  const cleaned = input.replace(/[£$€,\s]|GBP|EUR|USD/gi, "");
  if (!cleaned) return null;
  const negative = /^\(.*\)$/.test(cleaned) || cleaned.startsWith("-");
  const num = Number(cleaned.replace(/[()-]/g, ""));
  if (!Number.isFinite(num)) return null;
  const pence = Math.round(num * 100);
  return negative ? -pence : pence;
}

export function poundsToPence(pounds: number): Pence {
  return Math.round(pounds * 100);
}

export function penceToPounds(pence: Pence): number {
  return pence / 100;
}

/** Plain "1234.50" for CSV export. */
export function penceToDecimal(pence: Pence): string {
  const sign = pence < 0 ? "-" : "";
  const abs = Math.abs(pence);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}
