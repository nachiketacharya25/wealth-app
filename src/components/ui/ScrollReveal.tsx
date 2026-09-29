"use client";
import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger);

/**
 * Reveals each direct child (after the first `skip`) as it scrolls into view, batched so
 * rows entering together stagger. Initial state is set from JS, so without JS or under
 * reduced motion the content is simply visible.
 */
export function ScrollReveal({ children, className, skip = 1 }: { children: React.ReactNode; className?: string; skip?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!ref.current) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const items = Array.from(ref.current.children).slice(skip) as HTMLElement[];
      if (!items.length) return;
      gsap.set(items, { opacity: 0, y: 24 });
      ScrollTrigger.batch(items, {
        // "top bottom" so content at the very end of a page (which may never reach a
        // higher line, even at max scroll) still reveals.
        start: "top bottom",
        once: true,
        // Clear the inline transform afterwards: a lingering one makes the card a containing block for fixed descendants.
        onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.6, ease: "power2.out", stagger: 0.08, overwrite: true, clearProps: "transform,opacity" }),
      });
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
