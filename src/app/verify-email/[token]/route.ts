import { NextResponse, type NextRequest } from "next/server";
import { consumeAuthToken, markEmailVerified } from "@/lib/data/repo";

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const userId = consumeAuthToken(token, "verify");
  if (userId) markEmailVerified(userId);
  return NextResponse.redirect(new URL(`/dashboard?verified=${userId ? "1" : "0"}`, process.env.APP_URL || req.url));
}
