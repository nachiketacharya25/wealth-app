"use client";
import { useEffect, useState } from "react";

/**
 * Keeps a component mounted through its CSS close transition (the open/close-class
 * pattern used by the transitions.dev recipes), then unmounts once `closeMs` elapses.
 */
export function useMountedTransition(open: boolean, closeMs = 150) {
  const [mounted, setMounted] = useState(open);
  const [phase, setPhase] = useState<"open" | "closing" | "closed">(open ? "open" : "closed");

  useEffect(() => {
    if (open) {
      setMounted(true);
      const raf = requestAnimationFrame(() => setPhase("open"));
      return () => cancelAnimationFrame(raf);
    }
    setPhase((p) => (p === "closed" ? p : "closing"));
    const t = setTimeout(() => {
      setPhase("closed");
      setMounted(false);
    }, closeMs);
    return () => clearTimeout(t);
  }, [open, closeMs]);

  return { mounted, phase };
}
