"use client";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

/**
 * Perspective tilt that follows the pointer, with a soft specular glare.
 * Adapted from the transitions.dev "card hover tilt" recipe: pointer tracked on the
 * flat outer wrapper, rotation/glare written as CSS custom properties on the inner
 * card so the transform stays GPU-composited. Pointer-only; inert under reduced motion.
 */
export function Tilt({ children, className, max = 7, glare = true }: { children: React.ReactNode; className?: string; max?: number; glare?: boolean }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const card = cardRef.current;
    if (!wrap || !card) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    const reset = () => {
      wrap.classList.remove("is-hover");
      card.classList.remove("is-tilting");
      card.style.setProperty("--tilt-rx", "0deg");
      card.style.setProperty("--tilt-ry", "0deg");
    };

    const track = (e: PointerEvent) => {
      if (reduce.matches || e.pointerType !== "mouse") return;
      const r = wrap.getBoundingClientRect();
      const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      wrap.classList.add("is-hover");
      card.classList.add("is-tilting");
      card.style.setProperty("--tilt-ry", `${((px - 0.5) * max * 2).toFixed(2)}deg`);
      card.style.setProperty("--tilt-rx", `${((0.5 - py) * max * 2).toFixed(2)}deg`);
      card.style.setProperty("--tilt-gx", `${(px * 100).toFixed(1)}%`);
      card.style.setProperty("--tilt-gy", `${(py * 100).toFixed(1)}%`);
    };

    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === "mouse") reset();
    };

    wrap.addEventListener("pointermove", track);
    wrap.addEventListener("pointerleave", onLeave);
    return () => {
      wrap.removeEventListener("pointermove", track);
      wrap.removeEventListener("pointerleave", onLeave);
    };
  }, [max]);

  return (
    <div ref={wrapRef} style={{ perspective: 1000 }} className={cn("t-tilt h-full", className)}>
      <div ref={cardRef} className="t-tilt-card relative h-full will-change-transform">
        {children}
        {glare && <div aria-hidden className="t-tilt-glare rounded-[inherit]" style={{ borderRadius: 14 }} />}
      </div>
    </div>
  );
}
