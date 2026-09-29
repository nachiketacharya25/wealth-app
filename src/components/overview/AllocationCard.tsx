"use client";
import { Box, Rows3 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { AllocationBar, type AllocationItem } from "@/components/charts/AllocationBar";
import type { GraphInput } from "@/components/three/WealthGraph3D";
import { Card, CardHeader, Segmented, Skeleton } from "@/components/ui/primitives";
import { useApi } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatINR, formatINRCompact, formatPct } from "@/lib/format";
import { SERIES } from "@/lib/palette";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { webglAvailable } from "@/lib/webgl";

const WealthGraph3D = dynamic(() => import("@/components/three/WealthGraph3D"), { ssr: false, loading: () => <Skeleton className="h-full w-full" /> });
const AllocationRing3D = dynamic(() => import("@/components/three/AllocationRing3D"), { ssr: false, loading: () => <Skeleton className="mx-auto size-56 rounded-full" /> });

type View = "ring" | "bar" | "graph";

export function AllocationCard({ items, total, netWorth, liabilities }: { items: AllocationItem[]; total: number; netWorth: number; liabilities: { id: string; label: string; value: number }[] }) {
  const [active, setActive] = useState<string | null>(null);
  const [view, setView] = useState<View>("ring");
  const [gl, setGl] = useState(true);
  const reduced = useReducedMotion();
  useEffect(() => {
    const ok = webglAvailable();
    setGl(ok);
    if (!ok) setView("bar");
  }, []);
  const { data: assetData } = useApi<{ rows: { id: string; name: string; value: number; allocationClass: string }[] }>(view === "graph" ? "/api/v1/assets" : null);

  const graph: GraphInput | null = useMemo(() => {
    if (!assetData) return null;
    return {
      netWorth,
      assets: total,
      liabilities,
      classes: items.map((c) => ({ ...c, items: assetData.rows.filter((r) => r.allocationClass === c.id).map((r) => ({ id: r.id, name: r.name, value: r.value })) })),
    };
  }, [assetData, items, liabilities, netWorth, total]);

  const sorted = [...items].filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  const focus = items.find((i) => i.id === active);

  const legend = (
    <ul className={cn("grid grid-cols-1 gap-x-6", view === "bar" && "sm:grid-cols-2")} onMouseLeave={() => setActive(null)}>
      {sorted.map((i) => (
        <li
          key={i.id}
          onMouseEnter={() => setActive(i.id)}
          onFocus={() => setActive(i.id)}
          tabIndex={0}
          className={cn("flex cursor-default items-center gap-3 border-b border-line py-2.5 text-[13px] outline-none transition-all duration-200", active && active !== i.id && "opacity-35", active === i.id && "translate-x-1")}
        >
          <span className="size-2.5 shrink-0 rounded-full shadow-[0_0_10px_currentColor]" style={{ background: SERIES[i.slot], color: SERIES[i.slot] }} aria-hidden />
          <span className="flex-1 truncate text-ink-2">{i.label}</span>
          <span className="num text-ink">{formatINRCompact(i.value)}</span>
          <span className="num w-12 text-right text-xs text-ink-3">{formatPct(i.weight, { dp: 1 })}</span>
        </li>
      ))}
    </ul>
  );

  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        title="Asset allocation"
        subtitle={`${formatINR(total)} across ${sorted.length} classes`}
        action={
          <Segmented<View>
            size="sm"
            label="Allocation view"
            value={view}
            onChange={setView}
            options={gl ? [{ value: "ring", label: "Ring" }, { value: "bar", label: "Bar" }, { value: "graph", label: "Constellation" }] : [{ value: "bar", label: "Bar" }]}
          />
        }
      />
      <div className="flex-1 px-5 pb-5 pt-4">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={view} initial={{ opacity: 0, y: 8, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)", transitionEnd: { filter: "none" } }} exit={{ opacity: 0, y: -6, filter: "blur(4px)" }} transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}>
            {view === "ring" && (
              <div className="grid items-center gap-4 sm:grid-cols-[1fr_1fr]">
                <div className="relative h-[280px]">
                  <AllocationRing3D items={items} active={active} onHover={setActive} reducedMotion={!!reduced} />
                  <div className="pointer-events-none absolute inset-0 grid place-items-center">
                    <AnimatePresence mode="wait">
                      <motion.div key={focus?.id ?? "total"} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }} transition={{ duration: 0.18 }} className="text-center">
                        <div className="eyebrow">{focus ? focus.label : "Total assets"}</div>
                        <div className="num mt-1 text-[20px] font-semibold text-gold-static">{formatINRCompact(focus ? focus.value : total)}</div>
                        {focus && <div className="num text-xs text-ink-3">{formatPct(focus.weight, { dp: 1 })}</div>}
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </div>
                {legend}
              </div>
            )}
            {view === "bar" && (
              <>
                <AllocationBar items={items} active={active} onHover={setActive} />
                <div className="mt-4">{legend}</div>
              </>
            )}
            {view === "graph" && (
              <div className="relative h-[320px] overflow-hidden rounded-xl border border-line bg-[radial-gradient(circle_at_50%_40%,#15171c,#060709_70%)]">
                {graph ? <WealthGraph3D input={graph} highlight={active} onHighlight={setActive} reducedMotion={!!reduced} /> : <Skeleton className="h-full w-full" />}
                <ul className="absolute right-3 top-3 space-y-1 rounded-md border border-line bg-canvas/70 px-2.5 py-2 text-[10.5px] backdrop-blur" onMouseLeave={() => setActive(null)}>
                  {sorted.map((i) => (
                    <li key={i.id} onMouseEnter={() => setActive(i.id)} className={cn("flex cursor-default items-center gap-1.5 transition-opacity", active && active !== i.id && "opacity-40")}>
                      <span className="size-2 rounded-full" style={{ background: SERIES[i.slot] }} aria-hidden />
                      <span className="text-ink-2">{i.label}</span>
                      <span className="num ml-auto pl-2 text-ink-3">{formatPct(i.weight, { dp: 0 })}</span>
                    </li>
                  ))}
                </ul>
                <div className="pointer-events-none absolute bottom-2 left-3 flex items-center gap-3 text-[10.5px] text-ink-3">
                  <span className="flex items-center gap-1"><Box className="size-3" /> Drag to rotate · scroll to zoom</span>
                  <span className="flex items-center gap-1"><Rows3 className="size-3" /> Wireframe = liabilities</span>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </Card>
  );
}
