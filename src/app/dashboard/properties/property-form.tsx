"use client";

import { useActionState, useState } from "react";
import { Button, Checkbox, Field, FormMessage, Input, Select } from "@/components/ui";
import { JURISDICTIONS, NATION_LABELS, findJurisdiction } from "@/lib/levy/jurisdictions";
import { suggestJurisdiction } from "@/lib/levy/postcodes";
import { ACCOMMODATION_TYPES } from "@/lib/levy/types";
import type { Property } from "@/lib/data/repo";
import { saveProperty, type PropertyFormState } from "./actions";

const NATIONS = ["scotland", "wales", "england", "northern_ireland"] as const;

export function PropertyForm({ property }: { property?: Property }) {
  const [state, action, pending] = useActionState<PropertyFormState, FormData>(
    saveProperty.bind(null, property?.id ?? null),
    {},
  );
  const [jurisdictionId, setJurisdictionId] = useState(property?.jurisdictionId ?? "");
  const [postcode, setPostcode] = useState(property?.postcode ?? "");
  const [vat, setVat] = useState(property?.vatRegistered ?? false);
  const suggestion = suggestJurisdiction(postcode);
  const j = findJurisdiction(jurisdictionId);
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} className="flex flex-col gap-8">
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-4 font-display text-lg font-semibold">The property</legend>
        <Field label="Name" htmlFor="name" hint="What you call it, e.g. “Leith flat”." error={fe.name} className="sm:col-span-2">
          <Input id="name" name="name" defaultValue={property?.name} required maxLength={80} />
        </Field>
        <Field label="Address" htmlFor="address" error={fe.address}>
          <Input id="address" name="address" defaultValue={property?.address} autoComplete="street-address" />
        </Field>
        <Field label="Postcode" htmlFor="postcode" error={fe.postcode}>
          <Input
            id="postcode"
            name="postcode"
            value={postcode}
            onChange={(e) => setPostcode(e.target.value)}
            autoComplete="postal-code"
            className="uppercase"
          />
        </Field>
        <Field
          label="Levy area"
          htmlFor="jurisdictionId"
          error={fe.jurisdictionId}
          className="sm:col-span-2"
          hint={
            suggestion && suggestion !== jurisdictionId ? (
              <>
                That postcode is usually in <strong>{findJurisdiction(suggestion)?.name}</strong>.{" "}
                <button type="button" className="font-semibold text-thistle underline" onClick={() => setJurisdictionId(suggestion)}>
                  Use it
                </button>{" "}
                (check with your council if you&apos;re near a boundary)
              </>
            ) : (
              j?.summary
            )
          }
        >
          <Select id="jurisdictionId" name="jurisdictionId" value={jurisdictionId} onChange={(e) => setJurisdictionId(e.target.value)} required>
            <option value="" disabled>
              Choose where the property is
            </option>
            {NATIONS.map((n) => (
              <optgroup key={n} label={NATION_LABELS[n]}>
                {JURISDICTIONS.filter((x) => x.nation === n).map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </Field>
        <Field label="Type of accommodation" htmlFor="accommodationType" error={fe.accommodationType} className="sm:col-span-2">
          <Select id="accommodationType" name="accommodationType" defaultValue={property?.accommodationType ?? "self_catering"}>
            {ACCOMMODATION_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </Select>
        </Field>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-4 font-display text-lg font-semibold">VAT</legend>
        <Checkbox
          name="vatRegistered"
          label="I'm VAT registered"
          hint="Levies charged as a percentage are worked out on the price without VAT."
          checked={vat}
          onChange={(e) => setVat(e.target.checked)}
        />
        {vat && (
          <Checkbox
            name="pricesIncludeVat"
            label="The prices I enter include VAT"
            hint="HostLedger will take the VAT off before working out the levy."
            defaultChecked={property?.pricesIncludeVat ?? true}
          />
        )}
      </fieldset>

      {j && (j.nation === "scotland" || j.registration) && (
        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 font-display text-lg font-semibold">Licences and registration</legend>
          {j.nation === "scotland" && (
            <>
              <Field label="Short-term let licence number" htmlFor="licenceNumber" error={fe.licenceNumber}>
                <Input id="licenceNumber" name="licenceNumber" defaultValue={property?.licenceNumber ?? ""} />
              </Field>
              <Field label="Licence expiry date" htmlFor="licenceExpiry" hint="We'll remind you 90 days before." error={fe.licenceExpiry}>
                <Input id="licenceExpiry" name="licenceExpiry" type="date" defaultValue={property?.licenceExpiry ?? ""} />
              </Field>
            </>
          )}
          {j.registration && (
            <Field
              label={j.nation === "wales" ? "Welsh Revenue Authority registration number" : "Short-term let registration number"}
              htmlFor="registrationNumber"
              hint={j.registration.note}
              error={fe.registrationNumber}
              className="sm:col-span-2"
            >
              <Input id="registrationNumber" name="registrationNumber" defaultValue={property?.registrationNumber ?? ""} />
            </Field>
          )}
        </fieldset>
      )}

      <div className="flex gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Saving…" : property ? "Save changes" : "Add property"}
        </Button>
      </div>
    </form>
  );
}
