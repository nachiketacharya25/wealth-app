"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

/**
 * Crossfades between keyed children in place, following the transitions.dev
 * "text states swap" recipe: old content exits up + blurs, then new content
 * enters from below. Works for any content, not just text.
 */
export function SwapView({ swapKey, children, className, durationMs = 200 }: { swapKey: string; children: React.ReactNode; className?: string; durationMs?: number }) {
  const [renderedKey, setRenderedKey] = useState(swapKey);
  const [renderedChildren, setRenderedChildren] = useState(children);
  const [phase, setPhase] = useState<"idle" | "exit" | "enter-start">("idle");
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (swapKey === renderedKey) {
      setRenderedChildren(children);
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setRenderedKey(swapKey);
      setRenderedChildren(children);
      return;
    }
    setPhase("exit");
    const t = setTimeout(() => {
      setRenderedKey(swapKey);
      setRenderedChildren(children);
      setPhase("enter-start");
      requestAnimationFrame(() => {
        void ref.current?.offsetHeight;
        setPhase("idle");
      });
    }, durationMs);
    return () => clearTimeout(t);
    // biome-ignore lint/correctness/useExhaustiveDependencies: children intentionally excluded to avoid re-trigger on every render
  }, [swapKey, durationMs]);

  return (
    <div
      ref={ref}
      className={cn("t-text-swap", phase === "exit" && "is-exit", phase === "enter-start" && "is-enter-start", className)}
      data-swap-key={renderedKey}
    >
      {renderedChildren}
    </div>
  );
}
