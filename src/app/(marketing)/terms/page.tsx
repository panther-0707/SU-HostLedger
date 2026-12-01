import type { Metadata } from "next";
import { ContactLine, LegalPage, Operator } from "@/components/legal";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Terms of service" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of service">
      <p>
        These are the terms for using HostLedger. By creating an account you agree to them. If you don&apos;t agree, please don&apos;t use the service.
      </p>

      <h2>Who we are</h2>
      <p>
        HostLedger is provided by <Operator />. Contact us at <ContactLine />.
      </p>

      <h2>What HostLedger does, and what it doesn&apos;t</h2>
      <p>
        HostLedger helps short-term let hosts keep records and prepare visitor levy returns, deadline reminders and Making Tax Digital figures.
        <strong> It does not submit anything to a council or HMRC for you.</strong> You are responsible for checking the figures and for filing and paying on time.
      </p>
      <p>
        HostLedger is software, not tax, legal or accounting advice. We check our rules against official council and government sources, but levy rules are new,
        differ by area and change, and some councils haven&apos;t published every detail. Where we aren&apos;t sure, the app says so. If something matters
        financially, confirm it with your council, HMRC or a qualified adviser.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>You must be 18 or over and give accurate details.</li>
        <li>Keep your password private. You&apos;re responsible for activity on your account.</li>
        <li>You&apos;re responsible for the information you enter and for having the right to enter it, including your guests&apos; details.</li>
      </ul>

      <h2>Free trial and payment</h2>
      <ul>
        <li>New accounts get 30 days free with every feature, no card needed.</li>
        <li>
          After that, adding new properties, bookings, imports and expenses needs a paid plan. You can always view, download and file what you already have.
        </li>
        <li>
          Plans are charged per property each month: Host £9 and Host + MTD £14 for each of your first five properties, then £6 and £10 for each property after that, plus VAT if it applies. Adding or removing a property changes the next charge
          and may be pro-rated.
        </li>
        <li>Subscriptions renew monthly until cancelled. Payments are taken by Stripe.</li>
        <li>
          Cancel any time in Billing. It then runs to the end of the month you&apos;ve paid for. We don&apos;t refund part months, except where the law says we must.
        </li>
        <li>We&apos;ll give you at least 30 days&apos; notice by email before changing prices.</li>
      </ul>

      <h2>Acceptable use</h2>
      <p>
        Don&apos;t break the law with HostLedger, try to get into other people&apos;s accounts, overload or probe the service, or copy it to build a competing product.
      </p>

      <h2>Your data</h2>
      <p>
        Your data is yours. You can export your returns and bookings and delete your account at any time. How we handle personal information is explained in the{" "}
        <a href="/privacy" className="font-semibold text-thistle underline">
          privacy policy
        </a>
        .
      </p>

      <h2>Availability</h2>
      <p>
        We work to keep HostLedger running and back up your data regularly, but we can&apos;t promise it will always be available or error-free. Keep your own copies of
        returns you&apos;ve filed.
      </p>

      <h2>Our responsibility to you</h2>
      <p>
        Nothing here limits liability that can&apos;t legally be limited, such as for death or personal injury caused by negligence, or for fraud. Otherwise, we aren&apos;t liable for
        losses we couldn&apos;t reasonably have predicted, for lost profit, or for penalties and interest a council or HMRC charges you. Our total liability for anything arising from
        the service is limited to the fees you paid us in the 12 months before the problem.
      </p>

      <h2>Ending things</h2>
      <p>
        You can stop using HostLedger and delete your account whenever you like. We may suspend or close an account that breaks these terms, giving notice where we reasonably can.
      </p>

      <h2>Changes and law</h2>
      <p>
        If we change these terms in a way that matters, we&apos;ll email you before it takes effect. These terms are governed by Scots law and the courts of Scotland.
        If you&apos;re a consumer, you keep any rights you have under the law of where you live.
      </p>
    </LegalPage>
  );
}
