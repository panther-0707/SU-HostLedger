import type { Metadata } from "next";
import { todayUK } from "@/lib/dates";
import { Calculator } from "./calculator";

export const metadata: Metadata = {
  title: "Visitor levy calculator",
  description: "Work out the visitor levy on a booking in Edinburgh, Glasgow, Aberdeen, Stirling, West Dunbartonshire or Cardiff.",
};

// The default "date booked" is today, so render per request.
export const dynamic = "force-dynamic";

export default function CalculatorPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-14">
      <h1 className="text-[2.6rem] font-bold">Visitor levy calculator</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-soft">
        Enter one booking to see what&apos;s owed and exactly how it&apos;s worked out. Free, and nothing is saved.
      </p>
      <div className="mt-10">
        <Calculator today={todayUK()} />
      </div>
    </div>
  );
}
