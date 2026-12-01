import { FULL_PRICE_UP_TO, PLANS as APP_PLANS } from "./plans";
import { encodeForm } from "./stripe";

type Fetch = typeof fetch;

interface Plan {
  key: "host" | "host_mtd";
  name: string;
  pence: number;
  extraPence: number;
  lookupKey: string;
}

// Lookup keys change whenever the pricing structure does, because Stripe prices can't be edited.
const PLANS: Plan[] = [
  { key: "host", name: "HostLedger Host", pence: APP_PLANS.host.pricePence, extraPence: APP_PLANS.host.extraPricePence, lookupKey: "hostledger_host_tiered" },
  { key: "host_mtd", name: "HostLedger Host + MTD", pence: APP_PLANS.host_mtd.pricePence, extraPence: APP_PLANS.host_mtd.extraPricePence, lookupKey: "hostledger_host_mtd_tiered" },
];

const EVENTS = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
];

export interface SetupResult {
  mode: "test" | "live";
  env: Record<string, string>;
  created: string[];
  reused: string[];
  notes: string[];
}

/**
 * Creates the two monthly prices and the webhook in a Stripe account, or finds them if they already exist,
 * so running it twice is safe. Returns the environment variables the app needs.
 */
export async function setupStripe(secretKey: string, appUrl: string, doFetch: Fetch = fetch): Promise<SetupResult> {
  if (!/^(sk|rk)_(test|live)_/.test(secretKey)) throw new Error("That doesn't look like a Stripe secret key (it should start with sk_test_ or sk_live_).");
  const mode = secretKey.includes("_live_") ? "live" : "test";

  async function api<T>(method: "GET" | "POST", path: string, params?: Record<string, unknown>): Promise<T> {
    const qs = method === "GET" && params ? `?${encodeForm(params)}` : "";
    const res = await doFetch(`https://api.stripe.com/v1${path}${qs}`, {
      method,
      headers: { Authorization: `Bearer ${secretKey}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: method === "POST" && params ? encodeForm(params) : undefined,
    });
    const json = (await res.json()) as T & { error?: { message?: string } };
    if (!res.ok) throw new Error(`Stripe: ${json.error?.message ?? res.status}`);
    return json;
  }

  const out: SetupResult = { mode, env: { STRIPE_SECRET_KEY: secretKey }, created: [], reused: [], notes: [] };

  for (const p of PLANS) {
    const found = await api<{ data: { id: string }[] }>("GET", "/prices", { lookup_keys: [p.lookupKey], active: true });
    let id = found.data[0]?.id;
    if (id) {
      out.reused.push(`${p.name} price`);
    } else {
      const product = await api<{ id: string }>("POST", "/products", { name: p.name });
      const price = await api<{ id: string }>("POST", "/prices", {
        product: product.id,
        currency: "gbp",
        billing_scheme: "tiered",
        tiers_mode: "graduated",
        tiers: [
          { up_to: FULL_PRICE_UP_TO, unit_amount: p.pence },
          { up_to: "inf", unit_amount: p.extraPence },
        ],
        recurring: { interval: "month" },
        lookup_key: p.lookupKey,
        tax_behavior: "exclusive",
      });
      id = price.id;
      out.created.push(`${p.name} price (£${p.pence / 100} each for the first ${FULL_PRICE_UP_TO} properties, £${p.extraPence / 100} after)`);
    }
    out.env[p.key === "host" ? "STRIPE_PRICE_HOST" : "STRIPE_PRICE_HOST_MTD"] = id;
  }

  const url = `${appUrl.replace(/\/+$/, "")}/api/stripe/webhook`;
  const hooks = await api<{ data: { id: string; url: string }[] }>("GET", "/webhook_endpoints", { limit: 100 });
  const existing = hooks.data.find((h) => h.url === url);
  if (existing) {
    out.reused.push("webhook");
    out.notes.push(
      `A webhook for ${url} already exists, and Stripe only shows its signing secret once. If you don't have it saved, delete that webhook in the Stripe dashboard and run this again.`,
    );
  } else {
    const hook = await api<{ secret: string }>("POST", "/webhook_endpoints", { url, enabled_events: EVENTS });
    out.created.push("webhook");
    out.env.STRIPE_WEBHOOK_SECRET = hook.secret;
  }

  out.notes.push(
    `Last manual step: open https://dashboard.stripe.com/${mode === "test" ? "test/" : ""}settings/billing/portal and click Save, so customers can cancel and update their card.`,
  );
  if (mode === "test") out.notes.push("You're in test mode: pay with card 4242 4242 4242 4242, any future date and any CVC. Nothing real is charged.");
  return out;
}
