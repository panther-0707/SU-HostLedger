/**
 * Creates the HostLedger prices and webhook in your Stripe account and prints the settings to paste into ~/hostledger.env.
 *
 *   ./deploy/run.sh stripe:setup           (asks for your secret key, nothing is stored)
 *
 * Use a TEST key (sk_test_...) first. Safe to run twice.
 */
import readline from "node:readline";
import { setupStripe } from "../src/lib/billing/setup";

function askHidden(q: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const w = (rl as unknown as { _writeToOutput: (s: string) => void });
    w._writeToOutput = (s) => { if (s.includes(q)) process.stdout.write(q); };
    rl.question(q, (a) => { rl.close(); process.stdout.write("\n"); resolve(a.trim()); });
  });
}

(async () => {
  const key = process.env.STRIPE_SECRET_KEY || (await askHidden("Stripe secret key (sk_test_...): "));
  const appUrl = process.env.APP_URL || "https://panther.tardis.ac";
  const r = await setupStripe(key, appUrl);
  console.log(`\nStripe ${r.mode.toUpperCase()} mode`);
  for (const c of r.created) console.log(`  created: ${c}`);
  for (const c of r.reused) console.log(`  already there: ${c}`);
  console.log("\nAdd these lines to ~/hostledger.env:\n");
  for (const [k, v] of Object.entries(r.env)) console.log(`${k}=${v}`);
  console.log("");
  for (const n of r.notes) console.log(`* ${n}`);
  console.log("\nThen: systemctl --user restart hostledger.service");
})().catch((e) => {
  console.error(`\nFailed: ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});
