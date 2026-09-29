"use client";
import { useCallback, useRef } from "react";

/** Replays the transitions.dev error shake on the referenced `.t-input` element. */
export function useShake<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const shake = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.classList.remove("is-shaking");
    void el.offsetWidth;
    el.classList.add("is-shaking");
    setTimeout(() => el.classList.remove("is-shaking"), 300);
  }, []);
  return { ref, shake };
}
