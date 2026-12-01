import type { Metadata } from "next";
import { ContactLine, LegalPage, Operator } from "@/components/legal";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy">
      <p>
        This explains what personal information HostLedger collects, why, and what you can do about it. It&apos;s written for hosts using
        HostLedger and for visitors to this website.
      </p>

      <h2>Who we are</h2>
      <p>
        HostLedger is run by <Operator />. For the information in your own account we are the &quot;controller&quot; under UK data protection law. Contact us
        at <ContactLine />.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Your account:</strong> your name, email address and a scrambled (hashed) version of your password. We never store your password itself.
        </li>
        <li>
          <strong>What you put in:</strong> properties, addresses, licence and registration numbers, bookings (dates, prices, channel, booking reference),
          expenses, and the returns you prepare. Bookings can include <strong>your guests&apos; names</strong> and how many adults and children stayed.
        </li>
        <li>
          <strong>Payments:</strong> if you subscribe, Stripe collects and holds your card details. We receive only your Stripe customer reference, your plan
          and the subscription status. We never see or store your full card number.
        </li>
        <li>
          <strong>Emails you paste in:</strong> booking confirmations you paste into &quot;Add from email&quot; are read to pull out the booking details.
          If the server owner has turned on AI reading, the pasted text is sent to Anthropic to do this (see below). Otherwise it stays on our server.
        </li>
        <li>
          <strong>Waitlist:</strong> if you leave your email and area on the website before signing up, we keep them to tell you when we cover that area.
        </li>
        <li>
          <strong>Technical:</strong> one cookie that keeps you signed in. Our server logs may record IP addresses and pages requested for security and fixing faults.
        </li>
      </ul>

      <h2>Your guests&apos; information</h2>
      <p>
        When you enter a guest&apos;s name you decide why and how it&apos;s used, which makes you responsible for it. We only store it for you and use it to
        run HostLedger, so for that information we act as your &quot;processor&quot;. Only add what you need. HostLedger works fine with just a booking reference.
      </p>

      <h2>Why we use it</h2>
      <ul>
        <li>To run your account and do what you ask: calculate levies, prepare returns, show deadlines (contract).</li>
        <li>To email you confirmations, password resets, receipts, and, if you leave reminders on, deadline reminders (contract and our legitimate interest in helping you meet deadlines).</li>
        <li>To take payment and keep records for tax and accounting (contract and legal obligation).</li>
        <li>To keep the service secure and fix faults (legitimate interests).</li>
      </ul>
      <p>We don&apos;t sell your information, and there is no advertising or tracking on HostLedger.</p>

      <h2>Who else handles it</h2>
      <ul>
        <li>
          <strong>Hosting:</strong> the service runs on servers operated by the Tardis Project in the UK.
        </li>
        <li>
          <strong>Stripe</strong> takes payments.
        </li>
        <li>
          <strong>An email provider</strong> sends our emails to you.
        </li>
        <li>
          <strong>Anthropic</strong> only if AI reading of pasted emails is switched on.
        </li>
      </ul>
      <p>
        Some of these may process data outside the UK. Where they do, we rely on the protections UK law allows for that, such as the UK&apos;s approved
        transfer arrangements. We share information with authorities only when the law requires it.
      </p>

      <h2>How long we keep it</h2>
      <p>
        Your data stays while your account is open. Delete your account in Settings and your properties, bookings, expenses and returns are removed from our
        live database straight away. Backups are overwritten within about 14 days. We keep payment and invoice records for 6 years because tax law requires it.
        Download any returns you need first, because councils and HMRC may ask you to keep records for several years.
      </p>

      <h2>Your rights</h2>
      <p>
        You can ask to see, correct, export or delete your information, to object to how we use it, or to restrict it. Most of this you can do yourself in the app.
        For anything else, contact <ContactLine />. If you aren&apos;t happy with our answer, you can complain to the Information Commissioner&apos;s Office at{" "}
        <a href="https://ico.org.uk/make-a-complaint/" className="font-semibold text-thistle underline">
          ico.org.uk
        </a>
        .
      </p>

      <h2>Cookies</h2>
      <p>
        We set one cookie, <code>hl_session</code>, to keep you signed in. It&apos;s strictly necessary, so no consent banner is needed. We use no analytics or advertising cookies.
      </p>

      <h2>Security</h2>
      <p>
        Passwords are hashed, sessions are random and revocable, every query is limited to your own account, and the site is served over HTTPS. No service is perfectly
        secure. If something affecting you goes wrong we&apos;ll tell you and, where required, the ICO.
      </p>

      <h2>Changes</h2>
      <p>If we change this policy in a way that matters, we&apos;ll email you before it takes effect.</p>
    </LegalPage>
  );
}
