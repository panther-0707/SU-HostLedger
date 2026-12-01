"use client";

import { Button } from "@/components/ui";

export default function DashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-lg border border-postbox/30 bg-surface p-8">
      <h1 className="text-2xl font-bold">Something went wrong loading this page</h1>
      <p className="mt-2 max-w-xl text-muted">
        Your data is safe. Try again, and if it keeps happening, sign out and back in.
      </p>
      <Button className="mt-5" onClick={() => reset()}>
        Try again
      </Button>
    </div>
  );
}
