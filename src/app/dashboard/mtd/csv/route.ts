import { getCurrentUser } from "@/lib/auth/session";
import { todayUK } from "@/lib/dates";
import { listExpenses } from "@/lib/data/repo";
import { penceToDecimal } from "@/lib/money";
import { expenseCategoryLabel, taxYearBounds, taxYearLabel, taxYearOf } from "@/lib/mtd/mtd";
import { mtdOverview } from "@/lib/services";

const cell = (v: string | number) => {
  const raw = String(v);
  // Stop spreadsheet apps running anything that looks like a formula.
  const s = !/^-?\d+(\.\d+)?$/.test(raw) && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in to download.", { status: 401 });
  const current = taxYearOf(todayUK());
  const y = Number(new URL(req.url).searchParams.get("year"));
  const year = y >= 2020 && y <= current + 1 ? y : current;
  const o = mtdOverview(user.id, year);
  const { start, end } = taxYearBounds(year);

  const rows: (string | number)[][] = [
    ["HostLedger MTD figures", taxYearLabel(year)],
    [],
    ["quarter", "period_start", "period_end", "update_due", "income", "expenses", "profit", "ytd_income", "ytd_expenses"],
    ...o.quarters.map((q) => [
      `Q${q.index}`,
      q.start,
      q.end,
      q.updateDue,
      penceToDecimal(q.incomePence),
      penceToDecimal(q.expensesPence),
      penceToDecimal(q.profitPence),
      penceToDecimal(q.cumulativeIncomePence),
      penceToDecimal(q.cumulativeExpensesPence),
    ]),
    [],
    ["expenses"],
    ["date", "category", "description", "amount"],
    ...listExpenses(user.id, start, end).map((e) => [e.date, expenseCategoryLabel(e.category), e.description, penceToDecimal(e.amountPence)]),
  ];
  return new Response(rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n", {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="hostledger-mtd-${year}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
