"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useEffect, useRef, useState } from "react";
import { Sparkline } from "@/components/charts/Sparkline";
import { Delta } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { formatINRCompact, formatPct } from "@/lib/format";
import { SERIES } from "@/lib/palette";
import { useReducedMotion } from "@/lib/use-reduced-motion";

export interface CarouselHolding {
  symbol: string;
  name: string;
  assetClass: "EQUITY" | "ETF" | "MUTUAL_FUND";
  value: number;
  pnl: number;
  pnlPct: number;
  weight: number;
}

const CLASS_SLOT = { EQUITY: 0, MUTUAL_FUND: 1, ETF: 2 } as const;
const CLASS_LABEL = { EQUITY: "Stock", MUTUAL_FUND: "Mutual fund", ETF: "ETF" } as const;

/**
 * 3D scale carousel (coverflow). Cards fan out in depth around the active one.
 * Drag, arrow keys or the buttons move it; it auto-advances until the user interacts.
 */
export function HoldingsCarousel<T extends CarouselHolding>({ items, sparks, onSelect }: { items: T[]; sparks: Record<string, number[]>; onSelect: (h: T) => void }) {
  const [index, setIndex] = useState(0);
  const [interacted, setInteracted] = useState(false);
  const reduced = useReducedMotion();
  const n = items.length;
  const trackRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const drag = useRef<{ startX: number; active: boolean } | null>(null);

  const go = (i: number) => {
    const next = (i + n) % n;
    setIndex(next);
    setInteracted(true);
    onSelect(items[next]);
  };

  useEffect(() => {
    if (reduced || interacted || n < 2) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % n), 3800);
    return () => clearInterval(t);
  }, [reduced, interacted, n]);

  useGSAP(
    () => {
      items.forEach((h, i) => {
        const el = cardRefs.current[h.symbol];
        if (!el) return;
        let off = i - index;
        if (off > n / 2) off -= n;
        if (off < -n / 2) off += n;
        const abs = Math.abs(off);
        const hidden = abs > 3;
        gsap.to(el, {
          x: off * 175,
          z: -abs * 140,
          rotateY: off === 0 ? 0 : off > 0 ? -38 : 38,
          scale: off === 0 ? 1.06 : 0.9,
          opacity: hidden ? 0 : 1 - abs * 0.22,
          zIndex: 10 - abs,
          pointerEvents: hidden ? "none" : "auto",
          duration: reduced ? 0 : 0.6,
          ease: "elastic.out(1, 0.75)",
          overwrite: "auto",
        });
      });
    },
    { dependencies: [index, n, reduced], scope: trackRef },
  );

  return (
    <div
      className="relative select-none outline-none"
      role="region"
      aria-roledescription="carousel"
      aria-label="Largest holdings"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(index + 1);
        if (e.key === "ArrowLeft") go(index - 1);
      }}
      onMouseEnter={() => setInteracted(true)}
    >
      <div
        ref={trackRef}
        className="relative mx-auto h-[250px] w-full cursor-grab touch-pan-y active:cursor-grabbing"
        style={{ perspective: 1200 }}
        onPointerDown={(e) => {
          drag.current = { startX: e.clientX, active: true };
        }}
        onPointerUp={(e) => {
          if (!drag.current?.active) return;
          const dx = e.clientX - drag.current.startX;
          drag.current = null;
          if (dx < -40) go(index + 1);
          else if (dx > 40) go(index - 1);
        }}
      >
        {items.map((h, i) => {
          const off = ((i - index + n + Math.round(n / 2)) % n) - Math.round(n / 2);
          const abs = Math.abs(off);
          const color = SERIES[CLASS_SLOT[h.assetClass]];
          return (
            <button
              key={h.symbol}
              ref={(el) => {
                cardRefs.current[h.symbol] = el;
              }}
              type="button"
              onClick={() => (off === 0 ? onSelect(h) : go(i))}
              aria-label={`${h.name}, ${formatINRCompact(h.value)}`}
              aria-current={off === 0}
              tabIndex={off === 0 ? 0 : -1}
              className="absolute left-1/2 top-1/2 -ml-[115px] -mt-[118px] w-[230px] text-left"
              style={{ transformStyle: "preserve-3d" }}
            >
              <div
                className={cn(
                  "relative overflow-hidden rounded-2xl border p-4",
                  off === 0 ? "border-accent/35 shadow-[0_30px_60px_-24px_rgba(0,0,0,0.9),0_0_40px_-12px_rgba(212,175,106,0.45)]" : "border-line",
                )}
                style={{ background: `radial-gradient(120% 80% at 0% 0%, ${color}33, transparent 60%), linear-gradient(180deg, rgba(21,23,28,0.97), rgba(10,11,14,0.97))` }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-ink-2">{h.symbol}</span>
                  <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-ink-3">
                    <span className="size-1.5 rounded-full" style={{ background: color }} />
                    {CLASS_LABEL[h.assetClass]}
                  </span>
                </div>
                <div className="mt-1.5 line-clamp-1 text-[13px] font-medium text-ink">{h.name}</div>
                <div className="num mt-3 text-[26px] font-semibold leading-none tracking-[-0.03em] text-gold-static">{formatINRCompact(h.value)}</div>
                <div className="mt-0.5 text-xs">
                  <Delta value={h.pnl} pct={h.pnlPct} compact />
                </div>
                <Sparkline values={sparks[h.symbol] ?? []} width={198} height={46} className="mt-3" highlight={off === 0} />
                <div className="mt-2 text-[11px] text-ink-3">{formatPct(h.weight, { dp: 1 })} of portfolio</div>
              </div>
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex items-center justify-center gap-3">
        <button className="btn btn-ghost size-8 justify-center p-0" onClick={() => go(index - 1)} aria-label="Previous holding">
          <ChevronLeft className="size-4" />
        </button>
        <div className="flex gap-1.5">
          {items.map((h, i) => (
            <button key={h.symbol} onClick={() => go(i)} aria-label={`Show ${h.name}`} className={cn("h-1.5 rounded-full transition-all duration-300", i === index ? "w-6 bg-accent" : "w-1.5 bg-line-strong hover:bg-ink-3")} />
          ))}
        </div>
        <button className="btn btn-ghost size-8 justify-center p-0" onClick={() => go(index + 1)} aria-label="Next holding">
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  );
}
