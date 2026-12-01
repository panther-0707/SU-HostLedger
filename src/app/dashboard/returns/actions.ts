"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { todayUK } from "@/lib/dates";
import { recordFiling } from "@/lib/data/repo";
import { returnDetail } from "@/lib/services";

export type FilingAction = "filed" | "paid" | "unfiled" | "unpaid";

/** Mark one property's return (or all of them, with propertyId null) as submitted or paid. */
export async function updateFiling(
  jurisdictionId: string,
  periodKey: string,
  propertyId: string | null,
  action: FilingAction,
  reference?: string,
): Promise<{ error?: string }> {
  const user = await requireUser();
  const group = returnDetail(user.id, jurisdictionId, periodKey, todayUK());
  if (!group) return { error: "That return doesn't exist." };
  if (!["filed", "paid", "unfiled", "unpaid"].includes(action)) return { error: "Unknown action." };

  const targets = propertyId ? group.returns.filter((r) => r.property.id === propertyId) : group.returns;
  if (!targets.length) return { error: "That property isn't part of this return." };
  for (const r of targets) {
    recordFiling(
      user.id,
      {
        propertyId: r.property.id,
        jurisdictionId,
        periodKey,
        levyDuePence: r.levyReturn.levyDuePence,
        payablePence: r.levyReturn.payablePence,
      },
      action,
      reference?.trim().slice(0, 60) || null,
    );
  }
  revalidatePath("/dashboard", "layout");
  return {};
}
