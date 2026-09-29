"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useReducedMotion } from "@/lib/use-reduced-motion";

/** Tweens between values (≈600ms) and writes straight to the DOM — no React re-render per frame. */
export function AnimatedNumber({ value, format, className }: { value: number; format: (v: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const first = useRef(true);
  const state = useRef({ v: value });

  useEffect(() => {
    if (first.current || reduced) {
      first.current = false;
      state.current.v = value;
      if (ref.current) ref.current.textContent = format(value);
      return;
    }
    const tween = gsap.to(state.current, {
      v: value,
      duration: 0.6,
      ease: "power2.out",
      onUpdate: () => {
        if (ref.current) ref.current.textContent = format(state.current.v);
      },
    });
    return () => {
      tween.kill();
    };
  }, [value, format, reduced]);

  return (
    <span ref={ref} className={className} aria-live="polite">
      {format(value)}
    </span>
  );
}
