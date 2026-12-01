/**
 * Suggest a levy area from a postcode. Postcode districts don't follow
 * council boundaries exactly, so this is only ever shown as a suggestion
 * for the host to confirm.
 */

const DISTRICTS: Record<string, number[]> = {
  // City of Edinburgh: EH1–EH17 plus Newbridge, Kirkliston and South Queensferry
  edinburgh_EH: [...range(1, 17), 28, 29, 30],
  glasgow_G: [1, 2, 3, 4, 5, 11, 12, 13, 14, 15, 20, 21, 22, 23, 31, 32, 33, 34, 40, 41, 42, 43, 44, 45, 46, 51, 52, 53],
  west_dunbartonshire_G: [81, 82, 83],
  aberdeen_AB: [10, 11, 12, 13, 14, 15, 16, 21, 22, 23, 24, 25],
  stirling_FK: [7, 8, 9],
  cardiff_CF: [3, 5, 10, 11, 14, 15, 23, 24],
};

function range(a: number, b: number): number[] {
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
}

const SCOTTISH_AREAS = ["AB", "DD", "DG", "EH", "FK", "G", "HS", "IV", "KA", "KW", "KY", "ML", "PA", "PH", "ZE"];
const WELSH_AREAS = ["CF", "LD", "LL", "NP", "SA"];

export function suggestJurisdiction(postcode: string): string | null {
  const pc = postcode.toUpperCase().replace(/\s+/g, "");
  // A full postcode ends with a 3-character inward code (digit + 2 letters); the district is in the part before it.
  const outward = /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(pc) ? pc.slice(0, -3) : pc;
  const m = outward.match(/^([A-Z]{1,2})(\d{1,2})[A-Z]?$/);
  if (!m) return null;
  const area = m[1];
  const district = Number(m[2]);

  for (const [key, districts] of Object.entries(DISTRICTS)) {
    const [jid, prefix] = [key.slice(0, key.lastIndexOf("_")), key.slice(key.lastIndexOf("_") + 1)];
    if (prefix === area && districts.includes(district)) return jid;
  }
  if (area === "BT") return "northern_ireland";
  if (SCOTTISH_AREAS.includes(area)) return "scotland_other";
  if (WELSH_AREAS.includes(area)) return "wales_other";
  // TD and SY straddle borders; don't guess.
  if (area === "TD" || area === "SY") return null;
  return "england";
}
