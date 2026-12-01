import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

/* ---------- buttons ---------- */

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-thistle text-white hover:bg-thistle-dark disabled:bg-thistle/50",
  secondary: "bg-surface text-ink border border-line-strong hover:border-ink disabled:text-muted",
  ghost: "text-ink hover:bg-thistle-tint",
  danger: "bg-surface text-postbox border border-postbox/40 hover:bg-postbox-tint",
};
const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-sm",
  md: "h-10 px-4 text-[0.9375rem]",
  lg: "h-12 px-6 text-base",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors disabled:cursor-not-allowed whitespace-nowrap",
    VARIANTS[variant],
    SIZES[size],
    extra,
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function LinkButton({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

/* ---------- layout ---------- */

export function Panel({ className, children, ...rest }: ComponentProps<"section">) {
  return (
    <section className={cx("rounded-lg border border-line bg-surface", className)} {...rest}>
      {children}
    </section>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h1 className="text-[2rem] font-bold">{title}</h1>
        {description && <p className="mt-2 text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line-strong bg-surface px-6 py-12 text-center">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-muted">{body}</p>
      {action && <div className="mt-6 flex justify-center gap-2">{action}</div>}
    </div>
  );
}

/* ---------- forms ---------- */

const CONTROL =
  "w-full rounded-md border border-line-strong bg-surface px-3 h-10 text-[0.9375rem] text-ink placeholder:text-muted/70 focus:border-thistle focus:outline-none focus:ring-2 focus:ring-thistle/25 disabled:bg-paper";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cx(CONTROL, className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cx(CONTROL, "pr-8", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cx(CONTROL, "h-auto py-2", className)} {...props} />;
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-[0.8125rem] text-muted">{hint}</p>}
      {error && <p className="text-[0.8125rem] font-medium text-postbox">{error}</p>}
    </div>
  );
}

export function Checkbox({ label, hint, ...props }: ComponentProps<"input"> & { label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" className="mt-1 size-4 accent-thistle" {...props} />
      <span>
        <span className="text-sm font-semibold">{label}</span>
        {hint && <span className="block text-[0.8125rem] text-muted">{hint}</span>}
      </span>
    </label>
  );
}

export function FormMessage({ tone, children }: { tone: "error" | "success" | "info"; children: ReactNode }) {
  const tones = {
    error: "bg-postbox-tint text-postbox border-postbox/30",
    success: "bg-moss-tint text-moss border-moss/30",
    info: "bg-loch-tint text-loch border-loch/30",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx("rounded-md border px-4 py-3 text-sm", tones[tone])}>
      {children}
    </div>
  );
}

/* ---------- status ---------- */

export type Tone = "overdue" | "soon" | "upcoming" | "info" | "done" | "neutral";

const TONES: Record<Tone, string> = {
  overdue: "bg-postbox-tint text-postbox",
  soon: "bg-amber-tint text-amber",
  upcoming: "bg-loch-tint text-loch",
  info: "bg-thistle-tint text-thistle-dark",
  done: "bg-moss-tint text-moss",
  neutral: "bg-paper text-muted border border-line",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-semibold whitespace-nowrap", TONES[tone], className)}>
      {children}
    </span>
  );
}

export const SEVERITY_LABEL: Record<Exclude<Tone, "neutral">, string> = {
  overdue: "Overdue",
  soon: "Due soon",
  upcoming: "Coming up",
  info: "Heads up",
  done: "Done",
};

export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="border-l-2 border-ink pl-4">
      <div className="text-sm text-muted">{label}</div>
      <div className="mt-1 font-display text-[1.75rem] font-bold tabular">{value}</div>
      {note && <div className="mt-0.5 text-[0.8125rem] text-muted">{note}</div>}
    </div>
  );
}
