import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { findUserByEmail } from "@/lib/data/repo";
import { LoginForm } from "../auth-forms";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getCurrentUser()) redirect("/dashboard");
  const { next } = await searchParams;
  const demo = Boolean(findUserByEmail("demo@hostledger.app"));
  return (
    <>
      <h1 className="text-3xl font-bold">Sign in</h1>
      <p className="mb-8 mt-2 text-muted">Pick up where you left off with your returns.</p>
      <LoginForm next={next} demo={demo} />
    </>
  );
}
