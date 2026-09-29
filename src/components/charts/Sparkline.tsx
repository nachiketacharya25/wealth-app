"use client";
import { useId } from "react";

/** Lightweight SVG sparkline (no chart library) for table rows. */
export function Sparkline({ values, width = 96, height = 28, color, highlight = false, className }: { values: number[]; width?: number; height?: number; color?: string; highlight?: boolean; className?: string }) {
  const id = useId();
  if (values.length < 2) return <svg width={width} height={height} className={className} aria-hidden />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (width - 2) + 1, height - 2 - ((v - min) / span) * (height - 4)] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  const up = values[values.length - 1] >= values[0];
  const stroke = color ?? (up ? "#52c49a" : "#ec6f6a");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity={highlight ? 0.25 : 0.1} />
          <stop offset="100%" stopColor={stroke} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${d}L${width - 1},${height}L1,${height}Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke={stroke} strokeWidth={highlight ? 2 : 1.5} strokeLinecap="round" strokeLinejoin="round" style={{ transition: "stroke-width 150ms" }} />
    </svg>
  );
}
