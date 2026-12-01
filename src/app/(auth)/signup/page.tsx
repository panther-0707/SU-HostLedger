import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { SignupForm } from "../auth-forms";

export const metadata: Metadata = { title: "Create your account" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <>
      <h1 className="text-3xl font-bold">Create your account</h1>
      <p className="mb-8 mt-2 text-muted">
        Free for 30 days. No card needed. Add a property, bring in your bookings and see what you owe.
      </p>
      <SignupForm defaultPromo={typeof code === "string" ? code.slice(0, 60) : undefined} />
    </>
  );
}
