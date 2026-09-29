"use client";
import { cn } from "@/lib/cn";

export function TooltipBox({ title, rows, className }: { title: string; rows: { label: string; value: string; color?: string; emphasis?: boolean }[]; className?: string }) {
  return (
    <div className={cn("pointer-events-none min-w-[180px] rounded-lg border border-line-strong bg-surface-2/95 px-3 py-2.5 shadow-2xl backdrop-blur", className)}>
      <div className="mb-1.5 text-[11px] text-ink-3">{title}</div>
      <div className="space-y-1">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-ink-2">
              {r.color && <span className="h-0.5 w-2.5 rounded-full" style={{ background: r.color }} aria-hidden />}
              {r.label}
            </span>
            <span className={cn("num", r.emphasis ? "font-medium text-ink" : "text-ink-2")}>{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
