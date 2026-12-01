import { describe, expect, it } from "vitest";
import { setupStripe } from "./setup";

function fakeStripe(state: { prices?: Record<string, string>; hooks?: { id: string; url: string }[] } = {}) {
  const calls: { method: string; path: string; body: string }[] = [];
  const f = (async (url: string, init: RequestInit) => {
    const u = new URL(url);
    const path = u.pathname.replace("/v1", "");
    calls.push({ method: init.method!, path, body: String(init.body ?? u.search) });
    const json = (o: unknown) => new Response(JSON.stringify(o), { status: 200 });
    if (path === "/prices" && init.method === "GET") {
      const key = decodeURIComponent(u.search).match(/lookup_keys\[0\]=([^&]+)/)![1];
      return json({ data: state.prices?.[key] ? [{ id: state.prices[key] }] : [] });
    }
    if (path === "/products") return json({ id: "prod_1" });
    if (path === "/prices") return json({ id: `price_${calls.filter((c) => c.path === "/prices" && c.method === "POST").length}` });
    if (path === "/webhook_endpoints" && init.method === "GET") return json({ data: state.hooks ?? [] });
    if (path === "/webhook_endpoints") return json({ secret: "whsec_abc" });
    return new Response("{}", { status: 404 });
  }) as unknown as typeof fetch;
  return { f, calls };
}

describe("setupStripe", () => {
  it("creates both prices and the webhook on a fresh account", async () => {
    const { f, calls } = fakeStripe();
    const r = await setupStripe("sk_test_123", "https://panther.tardis.ac/", f);
    expect(r.mode).toBe("test");
    expect(r.env).toMatchObject({ STRIPE_SECRET_KEY: "sk_test_123", STRIPE_PRICE_HOST: "price_1", STRIPE_PRICE_HOST_MTD: "price_2", STRIPE_WEBHOOK_SECRET: "whsec_abc" });
    const priceBodies = calls.filter((c) => c.method === "POST" && c.path === "/prices").map((c) => decodeURIComponent(c.body));
    expect(priceBodies[0]).toContain("tiers[0][unit_amount]=900");
    expect(priceBodies[0]).toContain("tiers[0][up_to]=5");
    expect(priceBodies[0]).toContain("tiers[1][up_to]=inf");
    expect(priceBodies[0]).toContain("tiers[1][unit_amount]=600");
    expect(priceBodies[0]).toContain("tiers_mode=graduated");
    expect(priceBodies[1]).toContain("tiers[0][unit_amount]=1400");
    expect(priceBodies[1]).toContain("tiers[1][unit_amount]=1000");
    expect(priceBodies[0]).toContain("currency=gbp");
    expect(priceBodies[0]).toContain("recurring[interval]=month");
    const hook = decodeURIComponent(calls.find((c) => c.method === "POST" && c.path === "/webhook_endpoints")!.body);
    expect(hook).toContain("url=https://panther.tardis.ac/api/stripe/webhook");
    expect(hook).toContain("enabled_events[3]=customer.subscription.deleted");
  });

  it("reuses what exists instead of duplicating", async () => {
    const { f, calls } = fakeStripe({
      prices: { hostledger_host_tiered: "price_a", hostledger_host_mtd_tiered: "price_b" },
      hooks: [{ id: "we_1", url: "https://panther.tardis.ac/api/stripe/webhook" }],
    });
    const r = await setupStripe("sk_live_123", "https://panther.tardis.ac", f);
    expect(r.mode).toBe("live");
    expect(r.env).toMatchObject({ STRIPE_PRICE_HOST: "price_a", STRIPE_PRICE_HOST_MTD: "price_b" });
    expect(r.env.STRIPE_WEBHOOK_SECRET).toBeUndefined();
    expect(r.notes.join(" ")).toContain("only shows its signing secret once");
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
  });

  it("rejects things that aren't secret keys", async () => {
    await expect(setupStripe("pk_test_123", "https://x", fetch)).rejects.toThrow(/secret key/);
  });
});
