/**
 * Create and list promo codes that extend the free trial.
 *
 *   ./deploy/run.sh promo add EDINBURGH 90            (90 free days, unlimited uses, no expiry)
 *   ./deploy/run.sh promo add EDINBURGH 90 50         (...and at most 50 people)
 *   ./deploy/run.sh promo add EDINBURGH 90 50 2027-03-31   (...and the code stops working after that date)
 *   ./deploy/run.sh promo list
 *
 * Share a sign-up link that fills the code in for people:  https://levynudge.co.uk/signup?code=EDINBURGH
 */
import { createPromoCode, listPromoCodes } from "../src/lib/data/repo";

const [cmd, code, days, maxUses, expiresOn] = process.argv.slice(2);

if (cmd === "add" && code && days) {
  try {
    const p = createPromoCode({
      code,
      trialDays: Number(days),
      maxUses: maxUses ? Number(maxUses) : null,
      expiresOn: expiresOn || null,
    });
    console.log(`Created ${p.code}: ${p.trialDays} free days, ${p.maxUses ?? "unlimited"} uses, ${p.expiresOn ? `expires ${p.expiresOn}` : "no expiry"}.`);
    console.log(`Sign-up link: ${(process.env.APP_URL || "https://levynudge.co.uk").replace(/\/+$/, "")}/signup?code=${p.code}`);
  } catch (e) {
    console.error(`Failed: ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  }
} else if (cmd === "list") {
  const all = listPromoCodes();
  if (!all.length) console.log("No promo codes yet.");
  for (const p of all) console.log(`${p.code}  ${p.trialDays} days  used ${p.uses}${p.maxUses ? `/${p.maxUses}` : ""}  ${p.expiresOn ? `expires ${p.expiresOn}` : "no expiry"}`);
} else {
  console.log("Usage: promo add CODE DAYS [MAX_USES] [EXPIRES_YYYY-MM-DD]  |  promo list");
  process.exit(1);
}
