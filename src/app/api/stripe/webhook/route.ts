import { NextResponse } from "next/server";
import { forgetStripeEvent, recordStripeEvent } from "@/lib/data/repo";
import { verifyStripeSignature } from "@/lib/billing/stripe";
import { handleStripeEvent, type StripeEvent } from "@/lib/billing/webhook";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
  const raw = await req.text();
  if (!verifyStripeSignature(raw, req.headers.get("stripe-signature"), secret)) {
    return NextResponse.json({ error: "Bad signature" }, { status: 400 });
  }
  const event = JSON.parse(raw) as StripeEvent;
  // Stripe may deliver the same event more than once; only act on the first.
  if (!recordStripeEvent(event.id, event.type)) return NextResponse.json({ received: true, duplicate: true });
  try {
    await handleStripeEvent(event);
  } catch (e) {
    console.error("Stripe webhook failed", event.type, e);
    forgetStripeEvent(event.id); // so Stripe's retry is processed, not skipped as a duplicate
    return NextResponse.json({ error: "Handler failed" }, { status: 500 }); // Stripe will retry
  }
  return NextResponse.json({ received: true });
}
