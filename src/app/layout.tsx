import type { Metadata } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/public-sans";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "HostLedger: visitor levy and tax admin for UK holiday-let hosts",
    template: "%s · HostLedger",
  },
  description:
    "Bring in your Airbnb and Booking.com bookings and HostLedger works out the visitor levy, prepares your quarterly returns, and reminds you about registers, licences and Making Tax Digital.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-GB">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
