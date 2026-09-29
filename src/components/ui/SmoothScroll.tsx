"use client";
import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/use-reduced-motion";

/**
 * Inertial page scrolling (Lenis, MIT). Off under reduced motion. Inner scroll areas
 * (virtualized lists, dialogs, menus) opt out with the `data-lenis-prevent` attribute.
 */
export function SmoothScroll() {
  const reduced = useReducedMotion();
  const lenis = useRef<Lenis | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (reduced) return;
    const l = new Lenis({ autoRaf: true, lerp: 0.11, wheelMultiplier: 0.95, smoothWheel: true });
    lenis.current = l;
    return () => {
      l.destroy();
      lenis.current = null;
    };
  }, [reduced]);

  useEffect(() => {
    lenis.current?.scrollTo(0, { immediate: true });
  }, [pathname]);

  return null;
}
