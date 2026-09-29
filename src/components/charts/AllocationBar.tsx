"use client";
import { motion } from "motion/react";
import { SERIES } from "@/lib/palette";
import { cn } from "@/lib/cn";

export interface AllocationItem {
  id: string;
  label: string;
  slot: number;
  value: number;
  weight: number;
}

/** 100% stacked bar with 2px surface gaps between segments; hover links to the legend. */
export function AllocationBar({ items, active, onHover, height = 14 }: { items: AllocationItem[]; active: string | null; onHover: (id: string | null) => void; height?: number }) {
  const visible = items.filter((i) => i.weight > 0.001);
  return (
    <div className="flex w-full gap-[2px]" style={{ height }} role="img" aria-label={visible.map((i) => `${i.label} ${(i.weight * 100).toFixed(1)}%`).join(", ")} onMouseLeave={() => onHover(null)}>
      {visible.map((i, idx) => (
        <motion.div
          key={i.id}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1, opacity: active && active !== i.id ? 0.3 : 1 }}
          transition={{ duration: 0.6, delay: idx * 0.05, ease: [0.2, 0.8, 0.2, 1] }}
          style={{ width: `${i.weight * 100}%`, background: SERIES[i.slot], transformOrigin: "left" }}
          className={cn("h-full min-w-[3px] cursor-pointer", idx === 0 && "rounded-l-[4px]", idx === visible.length - 1 && "rounded-r-[4px]")}
          onMouseEnter={() => onHover(i.id)}
        />
      ))}
    </div>
  );
}
