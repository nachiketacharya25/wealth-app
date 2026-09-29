"use client";
import { useRef } from "react";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { cn } from "@/lib/cn";

if (typeof window !== "undefined") gsap.registerPlugin(SplitText);

/**
 * Word-by-word reveal via GSAP SplitText: each word rises out of a clip mask and de-blurs.
 * SplitText only wraps the text, so screen readers and crawlers read the title once.
 * `.text-reveal` is hidden until GSAP is ready only when scripting is on (see globals.css),
 * so no-JS and reduced-motion users see the title immediately.
 */
export function TextReveal({ text, className, delay = 0 }: { text: string; className?: string; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce) {
        el.classList.add("is-ready");
        return;
      }
      const split = new SplitText(el, { type: "words", wordsClass: "tr-word", mask: "words" });
      gsap.set(split.words, { yPercent: 110, opacity: 0, filter: "blur(6px)" });
      el.classList.add("is-ready");
      gsap.to(split.words, { yPercent: 0, opacity: 1, filter: "blur(0px)", duration: 0.7, ease: "power3.out", stagger: 0.07, delay, clearProps: "filter" });
      return () => split.revert();
    },
    { scope: ref, dependencies: [text, delay] },
  );

  return (
    <span ref={ref} className={cn("text-reveal", className)}>
      {text}
    </span>
  );
}
