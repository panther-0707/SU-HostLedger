import type { Metadata } from "next";
import { ForgotForm } from "../auth-forms";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-3xl font-bold">Reset your password</h1>
      <p className="mb-8 mt-2 text-muted">Enter your email and we&apos;ll send you a link to choose a new one.</p>
      <ForgotForm />
    </>
  );
}
