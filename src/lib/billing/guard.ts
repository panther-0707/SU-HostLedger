import { todayUK } from "@/lib/dates";
import type { User } from "@/lib/data/repo";
import { accessFor } from "./access";

/** True when the account may add new data (trial running or subscribed). */
export function canWrite(user: User): boolean {
  return accessFor(user, todayUK()).canWrite;
}
