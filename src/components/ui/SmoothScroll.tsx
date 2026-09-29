"use client";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/use-reduced-motion";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger);

/**
 * Inertial page scrolling (Lenis, MIT), driven by GSAP's ticker so ScrollTrigger reads the
 * smoothed position. Off under reduced motion. Inner scroll areas (virtualized lists,
 * dialogs, menus) opt out with the `data-lenis-prevent` attribute.
 */
export function SmoothScroll() {
  const reduced = useReducedMotion();
  const lenis = useRef<Lenis | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (reduced) return;
    const l = new Lenis({ autoRaf: false, lerp: 0.11, wheelMultiplier: 0.95, smoothWheel: true });
    lenis.current = l;
    l.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => l.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      l.destroy();
      lenis.current = null;
    };
  }, [reduced]);

  useEffect(() => {
    lenis.current?.scrollTo(0, { immediate: true });
    // New route content changes page height; recompute trigger positions.
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  return null;
}
