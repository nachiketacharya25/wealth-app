"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

/**
 * Crossfades between keyed children in place, following the transitions.dev
 * "text states swap" recipe: old content exits up + blurs, then new content
 * enters from below. Children stay live; only the outgoing view is a snapshot.
 */
export function SwapView({ swapKey, children, className, durationMs = 200 }: { swapKey: string; children: React.ReactNode; className?: string; durationMs?: number }) {
  const [shownKey, setShownKey] = useState(swapKey);
  const [phase, setPhase] = useState<"idle" | "exit" | "enter-start">("idle");
  const ref = useRef<HTMLDivElement>(null);
  const outgoing = useRef<React.ReactNode>(children);
  const exiting = shownKey !== swapKey;

  // Remember the last children committed under the current key, to show while it fades out.
  useLayoutEffect(() => {
    if (!exiting) outgoing.current = children;
  });

  useEffect(() => {
    if (shownKey === swapKey) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShownKey(swapKey);
      return;
    }
    setPhase("exit");
    const t = setTimeout(() => {
      setShownKey(swapKey);
      setPhase("enter-start");
      requestAnimationFrame(() => {
        void ref.current?.offsetHeight;
        setPhase("idle");
      });
    }, durationMs);
    return () => clearTimeout(t);
  }, [swapKey, shownKey, durationMs]);

  return (
    <div ref={ref} className={cn("t-text-swap", phase === "exit" && "is-exit", phase === "enter-start" && "is-enter-start", className)}>
      {exiting ? outgoing.current : children}
    </div>
  );
}
