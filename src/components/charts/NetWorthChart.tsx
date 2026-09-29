"use client";
import { useMemo } from "react";
import { AreaChart, Area, Grid, XAxis, YAxis, ChartTooltip, ChartMarkers } from "@/components/charts";
import { CHART } from "@/lib/palette";
import { formatINR, formatINRCompact } from "@/lib/format";

export interface NWPoint {
  t: string;
  netWorth: number;
  assets: number;
  liabilities: number;
}

export function NetWorthChart({
  points,
  range,
  overlays,
  milestones,
  height = 280,
}: {
  points: NWPoint[];
  range: string;
  overlays: { assets: boolean; liabilities: boolean };
  milestones: { t: string; label: string; value: number }[];
  height?: number;
}) {
  const data = useMemo(() => points.map((p) => ({ ...p, date: new Date(p.t) })), [points]);
  const first = data[0];

  return (
    <div
      style={{ height }}
      className="w-full"
      role="img"
      aria-label={`Net worth over ${range}: from ${formatINR(data[0]?.netWorth ?? 0)} to ${formatINR(data.at(-1)?.netWorth ?? 0)}`}
    >
      <AreaChart data={data} xDataKey="date" animationDuration={1100} className="h-full" aspectRatio="auto" yDomainFromZero={false} margin={{ top: 12, right: 64, bottom: 24, left: 8 }}>
        <Grid horizontal />
        {overlays.assets && <Area dataKey="assets" stroke={CHART.assets} strokeWidth={1.5} fillOpacity={0} showHighlight={false} />}
        {overlays.liabilities && <Area dataKey="liabilities" stroke={CHART.liabilities} strokeWidth={1.5} fillOpacity={0} showHighlight={false} />}
        <Area dataKey="netWorth" stroke={CHART.netWorth} fill={CHART.netWorth} strokeWidth={2.25} fillOpacity={0.22} gradientToOpacity={0} />
        <XAxis />
        <YAxis orientation="right" formatValue={(v) => formatINRCompact(v)} />
        <ChartTooltip
          rows={(point) => {
            const p = point as unknown as NWPoint & { netWorth: number };
            const rows: { label: string; value: string; color: string }[] = [
              { label: "Net worth", value: formatINR(p.netWorth), color: CHART.netWorth },
            ];
            if (overlays.assets) rows.push({ label: "Assets", value: formatINR(p.assets), color: CHART.assets });
            if (overlays.liabilities) rows.push({ label: "Liabilities", value: formatINR(p.liabilities), color: CHART.liabilities });
            if (first) rows.push({ label: "Since start of range", value: formatINR(p.netWorth - first.netWorth, { sign: true }), color: CHART.ink3 });
            return rows;
          }}
        />
        {milestones.length > 0 && (
          <ChartMarkers
            items={milestones.map((m) => ({
              date: new Date(m.t),
              icon: "★",
              title: m.label,
              color: CHART.netWorth,
            }))}
          />
        )}
      </AreaChart>
    </div>
  );
}
