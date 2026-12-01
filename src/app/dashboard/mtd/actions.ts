"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { READ_ONLY_MESSAGE } from "@/lib/billing/access";
import { canWrite } from "@/lib/billing/guard";
import { isISODate } from "@/lib/dates";
import { parseMoney } from "@/lib/money";
import { createExpense, deleteExpense, getProperty } from "@/lib/data/repo";
import { EXPENSE_CATEGORIES } from "@/lib/mtd/mtd";

export interface ExpenseFormState {
  error?: string;
  ok?: boolean;
}

const schema = z.object({
  date: z.string().refine(isISODate, "Enter the date of the expense."),
  category: z.enum(EXPENSE_CATEGORIES.map((c) => c.id) as [string, ...string[]], { message: "Choose a category." }),
  description: z.string().trim().max(200),
  amount: z.string().transform((v, ctx) => {
    const p = parseMoney(v);
    if (p === null || p <= 0) {
      ctx.addIssue({ code: "custom", message: "Enter the amount, like 45.00." });
      return 0;
    }
    return p;
  }),
  propertyId: z.string(),
});

export async function addExpense(_prev: ExpenseFormState, formData: FormData): Promise<ExpenseFormState> {
  const user = await requireUser();
  if (!canWrite(user)) return { error: READ_ONLY_MESSAGE };
  const parsed = schema.safeParse({
    date: formData.get("date") ?? "",
    category: formData.get("category") ?? "",
    description: formData.get("description") ?? "",
    amount: formData.get("amount") ?? "",
    propertyId: formData.get("propertyId") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  if (v.propertyId && !getProperty(user.id, v.propertyId)) return { error: "Choose one of your properties." };
  createExpense(user.id, {
    date: v.date,
    category: v.category,
    description: v.description,
    amountPence: v.amount,
    propertyId: v.propertyId || null,
  });
  revalidatePath("/dashboard/mtd");
  return { ok: true };
}

export async function removeExpense(id: string): Promise<void> {
  const user = await requireUser();
  deleteExpense(user.id, id);
  revalidatePath("/dashboard/mtd");
}
