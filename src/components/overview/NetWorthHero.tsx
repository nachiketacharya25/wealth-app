"use client";
import { useCallback, useEffect, useState } from "react";
import { NetWorthChart } from "@/components/charts/lazy";
import type { NWPoint } from "@/components/charts/NetWorthChart";
import { AmbientScene } from "@/components/three/AmbientScene";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { Card, Delta, DemoBadge, Segmented, Skeleton } from "@/components/ui/primitives";
import { useApi } from "@/lib/api";
import { formatINR, formatINRCompact, formatPct, formatTime } from "@/lib/format";
import { CHART } from "@/lib/palette";

const RANGES = ["1D", "1W", "1M", "3M", "6M", "1Y", "5Y", "ALL"] as const;
type Range = (typeof RANGES)[number];

interface History {
  range: Range;
  points: NWPoint[];
  change: number;
  changePct: number;
  high: number;
  low: number;
  milestones: { t: string; label: string; value: number }[];
}

const RANGE_LABEL: Record<Range, string> = { "1D": "past 24 hours", "1W": "past week", "1M": "past month", "3M": "past 3 months", "6M": "past 6 months", "1Y": "past year", "5Y": "past 5 years", ALL: "since tracking began" };

export function NetWorthHero({ netWorth, assets, liabilities, change, debtToAsset, marketOpen }: { netWorth: number; assets: number; liabilities: number; change: { abs: number; pct: number }; debtToAsset: number; marketOpen: boolean }) {
  const [range, setRange] = useState<Range>("1Y");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("meridian.range") as Range | null;
      if (saved && RANGES.includes(saved)) setRange(saved);
    } catch {}
  }, []);
  const [overlays, setOverlays] = useState({ assets: false, liabilities: false });
  const { data, isLoading } = useApi<History>(`/api/v1/networth/history?range=${range}`, {
    refreshInterval: marketOpen && (range === "1D" || range === "1W") ? 30_000 : 0,
  });
  const fmt = useCallback((v: number) => formatINR(Math.round(v)), []);

  const pick = (r: Range) => {
    setRange(r);
    try {
      localStorage.setItem("meridian.range", r);
    } catch {}
  };

  return (
    <Card className="lux-border overflow-hidden">
      <AmbientScene variant="hero" className="opacity-80" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_70%_at_0%_0%,rgba(212,175,106,0.10),transparent_60%)]" />
      <div className="relative flex flex-col gap-6 px-5 pt-5 md:px-7 md:pt-6 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="eyebrow">Total net worth</span>
            <DemoBadge />
          </div>
          <div className="num mt-4 text-[44px] font-semibold leading-none tracking-[-0.035em] drop-shadow-[0_2px_24px_rgba(212,175,106,0.25)] sm:text-[64px]">
            <AnimatedNumber value={netWorth} format={fmt} className="text-gold" />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px]">
            <Delta value={change.abs} pct={change.pct} className="font-semibold" />
            <span className="text-sm text-ink-3">today</span>
            <span className="hidden text-ink-3 sm:inline">·</span>
            <span className="text-xs text-ink-3">as of {formatTime(new Date().toISOString())} IST</span>
          </div>
          <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
            <div>
              <dt className="eyebrow">Assets</dt>
              <dd className="type-value mt-1.5">{formatINRCompact(assets)}</dd>
            </div>
            <div>
              <dt className="eyebrow">Liabilities</dt>
              <dd className="type-value mt-1.5">{formatINRCompact(liabilities)}</dd>
            </div>
            <div>
              <dt className="eyebrow">Debt-to-asset</dt>
              <dd className="type-value mt-1.5">{formatPct(debtToAsset, { dp: 1 })}</dd>
            </div>
          </dl>
        </div>
        <div className="flex flex-col items-start gap-3 lg:items-end">
          <Segmented options={RANGES} value={range} onChange={pick} label="Time range" />
          <div className="flex items-center gap-1.5" role="group" aria-label="Chart overlays">
            <span className="mr-1 text-[11px] text-ink-3">Overlay</span>
            {(["assets", "liabilities"] as const).map((k) => (
              <button key={k} className="chip" data-active={overlays[k]} aria-pressed={overlays[k]} onClick={() => setOverlays((o) => ({ ...o, [k]: !o[k] }))}>
                <span className="h-0.5 w-3 rounded-full" style={{ background: k === "assets" ? CHART.assets : CHART.liabilities }} aria-hidden />
                {k === "assets" ? "Assets" : "Liabilities"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="relative mt-4 px-2 md:px-4">
        {data ? (
          <div className={isLoading ? "opacity-60 transition-opacity" : "transition-opacity"}>
            <NetWorthChart points={data.points} range={data.range} overlays={overlays} milestones={data.milestones} height={300} />
          </div>
        ) : (
          <Skeleton className="mx-3 h-[280px]" />
        )}
      </div>

      <div className="relative flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line bg-canvas/30 px-5 py-3 text-xs backdrop-blur-sm md:px-7">
        {data && (
          <>
            <span className="text-ink-3">
              <Delta value={data.change} pct={data.changePct} compact /> <span className="ml-1">{RANGE_LABEL[data.range]}</span>
            </span>
            <span className="text-ink-3">
              High <span className="num text-ink-2">{formatINRCompact(data.high)}</span>
            </span>
            <span className="text-ink-3">
              Low <span className="num text-ink-2">{formatINRCompact(data.low)}</span>
            </span>
            {data.milestones.length > 0 && (
              <span className="flex items-center gap-1.5 text-ink-3">
                <span className="size-2 rounded-full bg-accent" aria-hidden />
                {data.milestones.map((m) => m.label).join(" · ")}
              </span>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
