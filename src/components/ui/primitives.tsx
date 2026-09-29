"use client";
import { AlertTriangle, Info } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { useSlidingPill } from "@/lib/use-sliding-pill";
import { TextReveal } from "./TextReveal";
import { formatINR, formatINRCompact, formatPct, toneOf } from "@/lib/format";

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLElement> & { as?: "section" | "div" }) {
  return (
    <section className={cn("card", className)} {...rest}>
      {children}
    </section>
  );
}

export function CardHeader({ title, subtitle, action, className }: { title: React.ReactNode; subtitle?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <header className={cn("flex items-start justify-between gap-4 px-5 pt-5", className)}>
      <div className="min-w-0">
        <h2 className="type-card-title">{title}</h2>
        {subtitle && <p className="type-card-sub mt-1">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}

export function Delta({ value, pct, className, compact }: { value?: number; pct?: number; className?: string; compact?: boolean }) {
  const tone = toneOf(value ?? pct ?? 0);
  const arrow = tone === "pos" ? "▲" : tone === "neg" ? "▼" : "";
  return (
    <span className={cn("num inline-flex items-center gap-[0.3em] whitespace-nowrap", tone === "pos" && "text-pos", tone === "neg" && "text-neg", tone === "neu" && "text-ink-2", className)}>
      {arrow && <span aria-hidden className="text-[0.55em]">{arrow}</span>}
      {value !== undefined && (compact ? formatINRCompact(value, { sign: true }) : formatINR(value, { sign: true }))}
      {pct !== undefined && <span className={cn(value !== undefined && "opacity-80")}>{value !== undefined ? `(${formatPct(pct, { sign: true })})` : formatPct(pct, { sign: true })}</span>}
      <span className="sr-only">{tone === "pos" ? "increase" : tone === "neg" ? "decrease" : "no change"}</span>
    </span>
  );
}

/**
 * Stat tile: label · value · optional delta · optional hint.
 * `size`: "lg" for the one or two headline figures in a row, "md" for the rest, "sm" inside dense cards.
 */
export function Metric({ label, value, delta, hint, className, size = "md" }: { label: string; value: React.ReactNode; delta?: React.ReactNode; hint?: React.ReactNode; className?: string; size?: "sm" | "md" | "lg" }) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="eyebrow">{label}</div>
      <div className={cn("truncate", size === "lg" ? "type-kpi-lg mt-2" : size === "sm" ? "type-value mt-1.5" : "type-kpi mt-2")}>{value}</div>
      {delta && <div className="mt-1.5 text-[12.5px] font-medium">{delta}</div>}
      {hint && <div className="type-meta mt-1.5">{hint}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden />;
}

export function DemoBadge({ className, label = "Demo data" }: { className?: string; label?: string }) {
  return (
    <span
      className={cn("inline-flex h-5 items-center gap-1 rounded-full border border-warn/30 bg-warn-soft px-2 text-[10px] font-semibold uppercase tracking-wider text-warn", className)}
      title="Simulated data for demonstration. Not live."
    >
      <span className="size-1.5 rounded-full bg-warn" aria-hidden />
      {label}
    </span>
  );
}

export function SourceBadge({ name, mode, className }: { name: string; mode?: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[11px] text-ink-3", className)} title={mode === "DEMO" ? `${name} — simulated` : name}>
      <span className={cn("size-1.5 rounded-full", mode === "LIVE" ? "bg-pos" : mode === "DEMO" ? "bg-warn" : "bg-ink-3")} aria-hidden />
      {name}
    </span>
  );
}

export function StatusDot({ status }: { status: string }) {
  const map: Record<string, string> = {
    CONNECTED: "bg-pos",
    SYNCING: "bg-accent animate-pulse-soft",
    ERROR: "bg-neg",
    DISCONNECTED: "bg-ink-3",
    MANUAL: "bg-ink-2",
  };
  return <span className={cn("inline-block size-2 shrink-0 rounded-full", map[status] ?? "bg-ink-3")} aria-hidden />;
}

export function EmptyState({ title, body, actions }: { title: string; body: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-5 grid size-12 place-items-center rounded-full border border-line-strong bg-surface-2">
        <span className="size-2 rounded-full bg-accent" />
      </div>
      <h2 className="font-display text-[30px] leading-tight tracking-tight text-ink">{title}</h2>
      <p className="type-subtitle mt-2 max-w-md">{body}</p>
      {actions && <div className="mt-6 flex gap-2">{actions}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-md border border-neg/25 bg-neg-soft px-4 py-3 text-sm text-ink">
      <AlertTriangle className="size-4 shrink-0 text-neg" aria-hidden />
      <span className="flex-1">{message}</span>
      {onRetry && (
        <button className="btn btn-ghost h-7" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function Notice({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn("flex items-start gap-2 text-[11px] leading-relaxed text-ink-3", className)}>
      <Info className="mt-px size-3 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="type-title">
          <TextReveal key={title} text={title} />
        </h1>
        {subtitle && <p className="type-subtitle mt-3">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-xs font-medium text-ink-2 transition-colors hover:text-accent-bright">
      {children}
    </Link>
  );
}

/** Segmented control with an animated active pill. */
export function Segmented<T extends string>({ options, value, onChange, label, size = "md" }: { options: readonly (NoInfer<T> | { value: NoInfer<T>; label: string })[]; value: T; onChange: (v: T) => void; label: string; size?: "sm" | "md" }) {
  const opts = options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  const { barRef, pillRef } = useSlidingPill<HTMLDivElement, HTMLSpanElement>(value);
  return (
    <div ref={barRef} role="radiogroup" aria-label={label} className="relative inline-flex items-center rounded-lg border border-line bg-canvas/70 p-0.5 backdrop-blur">
      <span
        ref={pillRef}
        aria-hidden
        className={cn(
          "t-tabs-pill top-0.5 rounded-md bg-[linear-gradient(180deg,rgba(212,175,106,0.22),rgba(212,175,106,0.08))] shadow-[0_1px_0_rgba(255,236,190,0.15)_inset,0_0_16px_-6px_rgba(212,175,106,0.5)]",
          size === "sm" ? "h-6" : "h-7",
        )}
      />
      {opts.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            data-active={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative z-[1] rounded-md font-medium transition-colors duration-200",
              size === "sm" ? "h-6 px-2 text-[11px]" : "h-7 px-2.5 text-xs",
              active ? "text-accent-bright" : "text-ink-3 hover:text-ink-2",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
