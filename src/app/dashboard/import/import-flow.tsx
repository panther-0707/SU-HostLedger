"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { FileUp } from "lucide-react";
import { Badge, Button, Field, FormMessage, Select } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { formatGBP } from "@/lib/money";
import { FORMAT_LABELS, type CsvFormat, type DateOrder } from "@/lib/import/csv";
import { commitImport, previewImport, type PreviewResult } from "./actions";

const STATE_BADGE = {
  new: { tone: "done", label: "New" },
  update: { tone: "upcoming", label: "Update" },
  error: { tone: "overdue", label: "Won't import" },
  skipped: { tone: "neutral", label: "Skipped" },
} as const;

export function ImportFlow({
  properties,
  initialProperty,
}: {
  properties: { id: string; name: string }[];
  initialProperty: string;
}) {
  const [propertyMode, setPropertyMode] = useState(initialProperty);
  const [format, setFormat] = useState<CsvFormat | "auto">("auto");
  const [dateOrder, setDateOrder] = useState<DateOrder>("auto");
  const [fileName, setFileName] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [done, setDone] = useState<{ created: number; updated: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const opts = { text, format, dateOrder, propertyMode };

  function runPreview(next: Partial<typeof opts> = {}) {
    setError(null);
    setDone(null);
    start(async () => {
      const res = await previewImport({ ...opts, ...next });
      if (res.error) {
        setPreview(null);
        setError(res.error);
      } else setPreview(res);
    });
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 3_500_000) {
      setError("That file is over 3.5 MB. Export a shorter date range and try again.");
      return;
    }
    const t = await file.text();
    setFileName(file.name);
    setText(t);
    runPreview({ text: t });
  }

  function runImport() {
    start(async () => {
      const res = await commitImport(opts);
      if (res.error) setError(res.error);
      else {
        setDone({ created: res.created ?? 0, updated: res.updated ?? 0 });
        setPreview(null);
        setText("");
        setFileName(null);
      }
    });
  }

  const importable = (preview?.counts?.new ?? 0) + (preview?.counts?.update ?? 0);

  return (
    <div className="flex flex-col gap-8">
      {done && (
        <FormMessage tone="success">
          Imported {done.created} new booking{done.created === 1 ? "" : "s"}
          {done.updated ? ` and updated ${done.updated}` : ""}.{" "}
          <Link href="/dashboard/returns" className="font-semibold underline">
            See your levy returns
          </Link>{" "}
          or{" "}
          <Link href="/dashboard/bookings" className="font-semibold underline">
            check the bookings
          </Link>
          .
        </FormMessage>
      )}
      {error && <FormMessage tone="error">{error}</FormMessage>}

      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Import into" htmlFor="propertyMode" hint={propertyMode === "match" ? "Rows are matched by listing name." : undefined}>
          <Select
            id="propertyMode"
            value={propertyMode}
            onChange={(e) => {
              setPropertyMode(e.target.value);
              if (text) runPreview({ propertyMode: e.target.value });
            }}
          >
            <option value="" disabled>
              Choose a property
            </option>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
            {properties.length > 1 && <option value="match">Match each row by listing name</option>}
          </Select>
        </Field>
        <Field label="File type" htmlFor="format">
          <Select
            id="format"
            value={format}
            onChange={(e) => {
              const f = e.target.value as CsvFormat | "auto";
              setFormat(f);
              if (text) runPreview({ format: f });
            }}
          >
            <option value="auto">Work it out for me</option>
            {Object.entries(FORMAT_LABELS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Date format" htmlFor="dateOrder">
          <Select
            id="dateOrder"
            value={dateOrder}
            onChange={(e) => {
              const d = e.target.value as DateOrder;
              setDateOrder(d);
              if (text) runPreview({ dateOrder: d });
            }}
          >
            <option value="auto">Work it out for me</option>
            <option value="dmy">Day/month/year (UK)</option>
            <option value="mdy">Month/day/year (US)</option>
          </Select>
        </Field>
      </div>

      <label
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-6 py-10 text-center transition-colors ${
          propertyMode ? "border-line-strong bg-surface hover:border-thistle" : "pointer-events-none border-line bg-paper opacity-60"
        }`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          onFile(e.dataTransfer.files[0]);
        }}
      >
        <FileUp className="size-8 text-thistle" aria-hidden />
        <span className="font-semibold">{fileName ? fileName : "Choose a CSV file or drop it here"}</span>
        <span className="text-sm text-muted">
          {propertyMode ? "Airbnb, Booking.com or the HostLedger template" : "Choose a property first"}
        </span>
        <input
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          disabled={!propertyMode}
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            // Let the same file be chosen again (e.g. to re-import after fixing it).
            e.target.value = "";
          }}
        />
      </label>

      {pending && !preview && <p className="text-sm text-muted">Reading the file…</p>}

      {preview?.rows && (
        <section aria-label="Import preview" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold">Check before importing</h2>
              <p className="mt-1 text-sm text-muted">
                Read as a {preview.formatLabel}, with {preview.dateOrder === "mdy" ? "month/day/year" : "day/month/year"} dates.{" "}
                {preview.counts!.new} new, {preview.counts!.update} to update, {preview.counts!.error} with problems,{" "}
                {preview.counts!.skipped} skipped. Levy on these stays: <strong>{formatGBP(preview.totalLevyPence ?? 0)}</strong>.
              </p>
            </div>
            <Button size="lg" disabled={pending || importable === 0} onClick={runImport}>
              {pending ? "Importing…" : `Import ${importable} booking${importable === 1 ? "" : "s"}`}
            </Button>
          </div>
          {preview.fileWarnings?.map((w) => (
            <FormMessage key={w} tone="info">
              {w}
            </FormMessage>
          ))}
          <div className="max-h-[32rem] overflow-auto rounded-lg border border-line bg-surface">
            <table className="ledger">
              <thead className="sticky top-0 bg-surface">
                <tr>
                  <th>Row</th>
                  <th>Result</th>
                  <th>Stay</th>
                  <th>Guest</th>
                  <th>Property</th>
                  <th className="num">Accommodation</th>
                  <th className="num">Levy</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((r) => (
                  <tr key={r.rowNumber}>
                    <td className="text-muted">{r.rowNumber}</td>
                    <td>
                      <Badge tone={STATE_BADGE[r.state].tone}>{STATE_BADGE[r.state].label}</Badge>
                      {r.status && r.status !== "confirmed" && <div className="mt-1 text-[0.75rem] text-muted">{r.status === "cancelled" ? "Cancelled" : "No-show"}</div>}
                    </td>
                    <td className="whitespace-nowrap">
                      {r.checkIn ? `${formatDate(r.checkIn)} – ${r.checkOut ? formatDate(r.checkOut) : "?"}` : "—"}
                      {r.messages.length > 0 && (
                        <ul className="mt-1 max-w-sm whitespace-normal text-[0.75rem] text-amber">
                          {r.messages.map((m) => (
                            <li key={m}>{m}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td>
                      {r.guestName ?? "—"}
                      {r.reference && <div className="text-[0.75rem] text-muted">{r.reference}</div>}
                    </td>
                    <td>{r.propertyName ?? "—"}</td>
                    <td className="num">{r.state === "error" || r.state === "skipped" ? "—" : formatGBP(r.accommodationPence)}</td>
                    <td className="num">{r.levyPence === null ? "—" : formatGBP(r.levyPence)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="rounded-lg border border-line bg-surface p-6">
        <h2 className="text-lg font-semibold">Where to find your export</h2>
        <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="font-semibold">Airbnb</dt>
            <dd className="mt-1 text-muted">Menu, then Reservations, then Export. Or Earnings, then Transaction history, then Export CSV.</dd>
          </div>
          <div>
            <dt className="font-semibold">Booking.com</dt>
            <dd className="mt-1 text-muted">Extranet, then Reservations. Pick the dates and choose Download.</dd>
          </div>
          <div>
            <dt className="font-semibold">Anything else</dt>
            <dd className="mt-1 text-muted">
              Fill in the{" "}
              <a href="/dashboard/import/template" className="font-semibold text-thistle underline">
                HostLedger template
              </a>{" "}
              from your spreadsheet.
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
