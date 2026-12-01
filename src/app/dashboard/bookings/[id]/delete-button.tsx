"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { removeBooking } from "../actions";

export function DeleteBookingButton({ bookingId }: { bookingId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  if (!confirming) {
    return (
      <Button variant="danger" onClick={() => setConfirming(true)}>
        Delete booking
      </Button>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <Button variant="danger" disabled={pending} onClick={() => start(() => removeBooking(bookingId))}>
        {pending ? "Deleting…" : "Yes, delete"}
      </Button>
      <Button variant="ghost" onClick={() => setConfirming(false)}>
        Cancel
      </Button>
    </div>
  );
}
