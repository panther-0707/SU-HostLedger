"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { removeProperty } from "../actions";

export function DeletePropertyButton({ propertyId, name }: { propertyId: string; name: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  if (!confirming) {
    return (
      <Button variant="danger" onClick={() => setConfirming(true)}>
        Delete property
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-sm font-semibold">Delete {name} and all its bookings?</span>
      <Button variant="danger" disabled={pending} onClick={() => start(() => removeProperty(propertyId))}>
        {pending ? "Deleting…" : "Yes, delete it"}
      </Button>
      <Button variant="ghost" onClick={() => setConfirming(false)}>
        Keep it
      </Button>
    </div>
  );
}
