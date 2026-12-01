"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { READ_ONLY_MESSAGE } from "@/lib/billing/access";
import { canWrite } from "@/lib/billing/guard";
import { syncSubscriptionQuantity } from "@/lib/billing/webhook";
import { isISODate } from "@/lib/dates";
import { createProperty, deleteProperty, updateProperty, type PropertyInput } from "@/lib/data/repo";
import { findJurisdiction } from "@/lib/levy/jurisdictions";
import { ACCOMMODATION_TYPES } from "@/lib/levy/types";

export interface PropertyFormState {
  error?: string;
  fieldErrors?: Partial<Record<keyof PropertyInput, string>>;
}

const optionalText = z
  .string()
  .trim()
  .max(120)
  .transform((s) => (s ? s : null));

const schema = z.object({
  name: z.string().trim().min(1, "Give the property a name you'll recognise.").max(80),
  address: z.string().trim().max(200),
  postcode: z.string().trim().toUpperCase().max(10),
  jurisdictionId: z.string().refine((v) => !!findJurisdiction(v), "Choose where the property is."),
  accommodationType: z.enum(ACCOMMODATION_TYPES.map((t) => t.id) as [string, ...string[]], {
    message: "Choose the type of accommodation.",
  }),
  vatRegistered: z.boolean(),
  pricesIncludeVat: z.boolean(),
  licenceNumber: optionalText,
  licenceExpiry: z
    .string()
    .trim()
    .refine((v) => !v || isISODate(v), "Enter a valid date.")
    .transform((v) => (v ? v : null)),
  registrationNumber: optionalText,
});

function readForm(formData: FormData) {
  return schema.safeParse({
    name: formData.get("name") ?? "",
    address: formData.get("address") ?? "",
    postcode: formData.get("postcode") ?? "",
    jurisdictionId: formData.get("jurisdictionId") ?? "",
    accommodationType: formData.get("accommodationType") ?? "",
    vatRegistered: formData.get("vatRegistered") === "on",
    pricesIncludeVat: formData.get("pricesIncludeVat") === "on",
    licenceNumber: formData.get("licenceNumber") ?? "",
    licenceExpiry: formData.get("licenceExpiry") ?? "",
    registrationNumber: formData.get("registrationNumber") ?? "",
  });
}

function errorsOf(error: z.ZodError): PropertyFormState {
  const fieldErrors: PropertyFormState["fieldErrors"] = {};
  for (const issue of error.issues) {
    const key = issue.path[0] as keyof PropertyInput;
    fieldErrors[key] ??= issue.message;
  }
  return { error: "Check the highlighted fields.", fieldErrors };
}

export async function saveProperty(
  propertyId: string | null,
  _prev: PropertyFormState,
  formData: FormData,
): Promise<PropertyFormState> {
  const user = await requireUser();
  if (!propertyId && !canWrite(user)) return { error: READ_ONLY_MESSAGE };
  const parsed = readForm(formData);
  if (!parsed.success) return errorsOf(parsed.error);
  const input = parsed.data as PropertyInput;

  let id = propertyId;
  if (propertyId) {
    if (!updateProperty(user.id, propertyId, input)) return { error: "That property no longer exists." };
  } else {
    id = createProperty(user.id, input).id;
    await syncSubscriptionQuantity(user.id);
  }
  revalidatePath("/dashboard", "layout");
  redirect(propertyId ? `/dashboard/properties/${id}?saved=1` : `/dashboard/properties/${id}?created=1`);
}

export async function removeProperty(propertyId: string): Promise<void> {
  const user = await requireUser();
  deleteProperty(user.id, propertyId);
  await syncSubscriptionQuantity(user.id);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/properties");
}
