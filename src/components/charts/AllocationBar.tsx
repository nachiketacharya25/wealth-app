"use client";
import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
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
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const segments = gsap.utils.toArray<HTMLElement>(".alloc-segment", containerRef.current);
      if (reduce) {
        gsap.set(segments, { scaleX: 1 });
        return;
      }
      gsap.fromTo(
        segments,
        { scaleX: 0 },
        { scaleX: 1, duration: 0.6, ease: "power2.out", stagger: 0.05, transformOrigin: "left" }
      );
    },
    { scope: containerRef, dependencies: [visible.map((i) => i.id).join(",")] }
  );

  return (
    <div
      ref={containerRef}
      className="flex w-full gap-[2px]"
      style={{ height }}
      role="img"
      aria-label={visible.map((i) => `${i.label} ${(i.weight * 100).toFixed(1)}%`).join(", ")}
      onMouseLeave={() => onHover(null)}
    >
      {visible.map((i, idx) => (
        <div
          key={i.id}
          style={{
            width: `${i.weight * 100}%`,
            background: SERIES[i.slot],
            opacity: active && active !== i.id ? 0.3 : 1,
            transition: "opacity 0.2s ease",
          }}
          className={cn("alloc-segment h-full min-w-[3px] cursor-pointer", idx === 0 && "rounded-l-[4px]", idx === visible.length - 1 && "rounded-r-[4px]")}
          onMouseEnter={() => onHover(i.id)}
        />
      ))}
    </div>
  );
}
