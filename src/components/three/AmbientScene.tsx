"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { prefersReducedMotion, webglAvailable } from "@/lib/webgl";

const GoldField = dynamic(() => import("./GoldField"), { ssr: false });

/**
 * Decorative 3D backdrop. Lazy-loaded, skipped under reduced motion or without WebGL,
 * and paused (frameloop "never") whenever it is offscreen or the tab is hidden.
 */
export function AmbientScene({ variant, className }: { variant: "login" | "hero"; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    // Defer until the page is interactive so the backdrop never competes with content.
    const start = () => setEnabled(!prefersReducedMotion() && webglAvailable());
    const id = window.requestIdleCallback ? window.requestIdleCallback(start) : window.setTimeout(start, 200);
    return () => (window.cancelIdleCallback ? window.cancelIdleCallback(id as number) : clearTimeout(id as number));
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting && !document.hidden), { threshold: 0 });
    io.observe(el);
    const onVis = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    <div ref={ref} aria-hidden className={cn(variant === "login" ? "fixed inset-0" : "absolute inset-0", "pointer-events-none overflow-hidden", className)}>
      {/* Absolute, not the class's default fixed: kept inside this clipped box so it can't widen the page. */}
      <div className="ambient absolute" />
      {enabled && (
        <div className={cn("absolute inset-0 transition-opacity duration-1000", variant === "hero" && "[mask-image:linear-gradient(90deg,transparent_0%,#000_45%,#000_100%)]")}>
          <GoldField variant={variant} active={visible} />
        </div>
      )}
    </div>
  );
}
