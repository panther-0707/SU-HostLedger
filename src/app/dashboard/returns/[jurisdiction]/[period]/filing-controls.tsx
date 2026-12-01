"use client";

import { useState, useTransition } from "react";
import { Printer } from "lucide-react";
import { Button, FormMessage, Input } from "@/components/ui";
import { updateFiling, type FilingAction } from "../../actions";

export function FilingControls({
  jurisdictionId,
  periodKey,
  allFiled,
  allPaid,
  isOpen,
  csvHref,
}: {
  jurisdictionId: string;
  periodKey: string;
  allFiled: boolean;
  allPaid: boolean;
  isOpen: boolean;
  csvHref: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState("");
  const [askRef, setAskRef] = useState(false);

  const run = (action: FilingAction, ref?: string) =>
    start(async () => {
      const res = await updateFiling(jurisdictionId, periodKey, null, action, ref);
      setError(res.error ?? null);
      setAskRef(false);
    });

  return (
    <div className="no-print flex flex-col gap-3">
      {error && <FormMessage tone="error">{error}</FormMessage>}
      <div className="flex flex-wrap items-center gap-2">
        {!allFiled && !isOpen && !askRef && (
          <Button onClick={() => setAskRef(true)} disabled={pending}>
            Mark as submitted
          </Button>
        )}
        {askRef && (
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              run("filed", reference);
            }}
          >
            <label htmlFor="filing-ref" className="sr-only">
              Submission reference
            </label>
            <Input
              id="filing-ref"
              className="w-56"
              placeholder="Submission reference (optional)"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              autoFocus
            />
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save as submitted"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setAskRef(false)}>
              Cancel
            </Button>
          </form>
        )}
        {allFiled && !allPaid && (
          <Button onClick={() => run("paid")} disabled={pending}>
            Mark as paid
          </Button>
        )}
        {allPaid && (
          <Button variant="secondary" onClick={() => run("unpaid")} disabled={pending}>
            Undo paid
          </Button>
        )}
        {allFiled && (
          <Button variant="ghost" onClick={() => run("unfiled")} disabled={pending}>
            Undo submitted
          </Button>
        )}
        <a className="inline-flex h-10 items-center rounded-md border border-line-strong bg-surface px-4 text-[0.9375rem] font-semibold hover:border-ink" href={csvHref}>
          Download CSV
        </a>
        <Button variant="secondary" onClick={() => window.print()}>
          <Printer className="size-4" aria-hidden /> Print or save as PDF
        </Button>
      </div>
      {isOpen && <p className="text-sm text-muted">This quarter is still running. You can submit once it ends.</p>}
    </div>
  );
}
