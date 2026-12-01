import type { Metadata } from "next";
import Link from "next/link";
import { peekAuthToken } from "@/lib/data/repo";
import { FormMessage } from "@/components/ui";
import { ResetForm } from "../../auth-forms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default async function ResetPasswordPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const valid = Boolean(peekAuthToken(token, "reset"));
  return (
    <>
      <h1 className="text-3xl font-bold">Choose a new password</h1>
      <div className="mt-8">
        {valid ? (
          <ResetForm token={token} />
        ) : (
          <FormMessage tone="error">
            This reset link has expired or already been used.{" "}
            <Link href="/forgot-password" className="font-semibold underline">
              Get a new link
            </Link>
          </FormMessage>
        )}
      </div>
    </>
  );
}
