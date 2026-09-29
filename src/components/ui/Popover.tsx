"use client";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { useMountedTransition } from "@/lib/use-mounted-transition";

/** Minimal accessible popover: click/Enter to toggle, Escape or outside click to close. */
export function Popover({
  trigger,
  children,
  align = "end",
  className,
  label,
}: {
  trigger: (props: { open: boolean; toggle: () => void; id: string }) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: "start" | "end";
  className?: string;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const { mounted, phase } = useMountedTransition(open, 150);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o), id })}
      {mounted && (
        <div
          id={id}
          role="dialog"
          aria-label={label}
          data-origin={align === "end" ? "top-right" : "top-left"}
          className={cn(
            "t-dropdown",
            phase === "open" && "is-open",
            phase === "closing" && "is-closing",
            "card absolute top-full z-50 mt-2 overflow-hidden bg-surface-2 shadow-2xl",
            align === "end" ? "right-0" : "left-0",
            className,
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
