import { templateCsv } from "@/lib/import/csv";

export function GET() {
  return new Response(templateCsv() + "\n", {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="hostledger-bookings-template.csv"',
    },
  });
}
