"use client";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

export function Modal({ open, onClose, title, children, className, side }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; className?: string; side?: "right" }) {
  const panel = useRef<HTMLDivElement>(null);
  // Rendered into <body> so the overlay always covers the viewport, whatever transforms or filters its callers sit inside.
  const [portal, setPortal] = useState<HTMLElement | null>(null);
  useEffect(() => setPortal(document.body), []);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && panel.current) {
        const f = panel.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          last.focus();
          e.preventDefault();
        } else if (!e.shiftKey && document.activeElement === last) {
          first.focus();
          e.preventDefault();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const t = setTimeout(() => panel.current?.querySelector<HTMLElement>("input,textarea,select,button")?.focus(), 30);
    return () => {
      document.removeEventListener("keydown", onKey);
      clearTimeout(t);
      prev?.focus?.();
    };
  }, [open, onClose]);

  if (!portal) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className={cn("fixed inset-0 z-[60] flex", side === "right" ? "justify-end" : "items-start justify-center p-4 pt-[12vh]")}>
          <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onClick={onClose} />
          <motion.div
            ref={panel}
            data-lenis-prevent
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={side === "right" ? { x: 40, opacity: 0 } : { y: 8, opacity: 0, scale: 0.985 }}
            animate={side === "right" ? { x: 0, opacity: 1 } : { y: 0, opacity: 1, scale: 1 }}
            exit={side === "right" ? { x: 40, opacity: 0 } : { y: 8, opacity: 0, scale: 0.985 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            className={cn("card relative flex flex-col overflow-hidden bg-surface shadow-2xl", side === "right" ? "h-full w-full max-w-[460px] rounded-none border-y-0 border-r-0" : "w-full max-w-lg", className)}
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <h2 className="text-sm font-medium">{title}</h2>
              <button onClick={onClose} className="btn btn-ghost size-7 justify-center p-0" aria-label="Close">
                <X className="size-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    portal,
  );
}
