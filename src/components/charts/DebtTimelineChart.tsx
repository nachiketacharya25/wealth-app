"use client";
import { AreaChart, Area, Grid, XAxis, YAxis, ChartTooltip } from "@/components/charts";
import { formatINR, formatINRCompact } from "@/lib/format";

/** Stacked projected outstanding per loan. Fills its parent's size. */
export function DebtTimelineChart({
  points,
  series,
  colors,
}: {
  points: { t: string; values: Record<string, number> }[];
  series: { id: string; label: string }[];
  colors: Record<string, string>;
}) {
  const chartData = points.map((p) => {
    let cumulative = 0;
    const stacked: Record<string, number> = {};
    // Stack from the last series to the first so the first series' Area
    // renders on top, matching the visual order of a recharts stackId chart.
    for (let i = series.length - 1; i >= 0; i--) {
      cumulative += p.values[series[i].id] ?? 0;
      stacked[series[i].id] = cumulative;
    }
    return { date: new Date(p.t), raw: p.values, ...stacked };
  });

  return (
    <AreaChart data={chartData} xDataKey="date" className="h-full" aspectRatio="auto" margin={{ top: 8, right: 64, bottom: 24, left: 8 }}>
      <Grid horizontal />
      {series.map((s) => (
        <Area key={s.id} dataKey={s.id} stroke={colors[s.id]} strokeWidth={1.5} fill={colors[s.id]} fillOpacity={0.12} showHighlight={false} />
      ))}
      <XAxis />
      <YAxis orientation="right" formatValue={(v) => formatINRCompact(v)} />
      <ChartTooltip
        rows={(point) => {
          const p = point as unknown as { raw: Record<string, number> };
          const total = series.reduce((sum, s) => sum + (p.raw[s.id] ?? 0), 0);
          return [
            ...series.map((s) => ({ label: s.label, value: formatINR(p.raw[s.id] ?? 0), color: colors[s.id] })),
            { label: "Total", value: formatINR(total), color: "var(--chart-tooltip-foreground)" },
          ];
        }}
      />
    </AreaChart>
  );
}
