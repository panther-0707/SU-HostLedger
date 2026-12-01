import type { Metadata } from "next";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-xl px-5 py-14">
      <h1 className="text-[2.4rem] font-bold">Contact us</h1>
      <p className="mb-8 mt-3 text-ink-soft">
        Questions, a council rule we&apos;ve got wrong, or managing lots of properties? Send a message and we&apos;ll reply by email.
      </p>
      <ContactForm />
    </div>
  );
}
