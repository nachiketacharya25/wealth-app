"use client";
import { LineChart, Line, Grid, XAxis, YAxis, ChartTooltip } from "@/components/charts";
import { formatINR, formatINRCompact } from "@/lib/format";
import { CHART } from "@/lib/palette";

/** Portfolio value vs amount invested over time. Fills its parent's size. */
export function PortfolioValueChart({ series }: { series: { t: string; value: number; invested: number }[] }) {
  const data = series.map((s) => ({ ...s, date: new Date(s.t) }));
  return (
    <LineChart data={data} xDataKey="date" className="h-full" aspectRatio="auto" margin={{ top: 8, right: 64, bottom: 24, left: 8 }}>
      <Grid horizontal />
      <Line dataKey="invested" stroke={CHART.liabilities} strokeWidth={1.5} />
      <Line dataKey="value" stroke={CHART.assets} strokeWidth={2} />
      <XAxis />
      <YAxis orientation="right" formatValue={(v) => formatINRCompact(v)} />
      <ChartTooltip
        rows={(point) => {
          const p = point as unknown as { value: number; invested: number };
          return [
            { label: "Current value", value: formatINR(p.value), color: CHART.assets },
            { label: "Invested", value: formatINR(p.invested), color: CHART.liabilities },
            { label: "Unrealised P&L", value: formatINR(p.value - p.invested, { sign: true }), color: CHART.ink3 },
          ];
        }}
      />
    </LineChart>
  );
}
