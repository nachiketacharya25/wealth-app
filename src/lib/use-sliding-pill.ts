"use client";
import { useLayoutEffect, useRef } from "react";

/**
 * transitions.dev "tabs sliding" orchestration: writes the active tab's offsetLeft/offsetWidth
 * onto a pill so CSS tweens it. First paint and resizes snap without a transition.
 * The active tab is the child of `bar` marked `data-active="true"`.
 */
export function useSlidingPill<Bar extends HTMLElement, Pill extends HTMLElement>(activeKey: string) {
  const barRef = useRef<Bar>(null);
  const pillRef = useRef<Pill>(null);
  const first = useRef(true);

  useLayoutEffect(() => {
    const bar = barRef.current;
    const pill = pillRef.current;
    if (!bar || !pill) return;

    const move = (animate: boolean) => {
      const tab = bar.querySelector<HTMLElement>('[data-active="true"]');
      if (!tab) {
        pill.style.opacity = "0";
        return;
      }
      pill.style.opacity = "1";
      if (!animate) {
        const prev = pill.style.transition;
        pill.style.transition = "none";
        pill.style.transform = `translateX(${tab.offsetLeft}px)`;
        pill.style.width = `${tab.offsetWidth}px`;
        void pill.offsetWidth;
        pill.style.transition = prev;
      } else {
        pill.style.transform = `translateX(${tab.offsetLeft}px)`;
        pill.style.width = `${tab.offsetWidth}px`;
      }
    };

    move(!first.current);
    first.current = false;

    // ResizeObserver reports once on observe(); skip it so it can't snap an in-flight slide.
    let initial = true;
    const ro = new ResizeObserver(() => {
      if (initial) {
        initial = false;
        return;
      }
      move(false);
    });
    ro.observe(bar);
    return () => ro.disconnect();
  }, [activeKey]);

  return { barRef, pillRef };
}
