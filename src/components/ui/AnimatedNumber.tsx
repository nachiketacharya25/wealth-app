"use client";
import { animate, useMotionValue } from "motion/react";
import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/use-reduced-motion";

/** Tweens between values (≈600ms) and writes straight to the DOM — no React re-render per frame. */
export function AnimatedNumber({ value, format, className }: { value: number; format: (v: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const mv = useMotionValue(value);
  const reduced = useReducedMotion();
  const first = useRef(true);

  useEffect(() => {
    if (first.current || reduced) {
      first.current = false;
      mv.set(value);
      if (ref.current) ref.current.textContent = format(value);
      return;
    }
    const controls = animate(mv, value, {
      duration: 0.6,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = format(v);
      },
    });
    return () => controls.stop();
  }, [value, format, mv, reduced]);

  return (
    <span ref={ref} className={className} aria-live="polite">
      {format(value)}
    </span>
  );
}
