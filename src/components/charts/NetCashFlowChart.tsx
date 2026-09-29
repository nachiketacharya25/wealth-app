"use client";
import { BarChart, Bar, BarXAxis, Grid, YAxis, ChartTooltip } from "@/components/charts";
import { formatINR, formatINRCompact } from "@/lib/format";
import { CHART } from "@/lib/palette";

/** Monthly net cash flow, green above zero and red below. Fills its parent's size. */
export function NetCashFlowChart({ data }: { data: { label: string; net: number; month: string }[] }) {
  const rows = data.map((d) => ({
    ...d,
    netPos: d.net >= 0 ? d.net : null,
    netNeg: d.net < 0 ? d.net : null,
  }));
  return (
    <BarChart data={rows} xDataKey="label" className="h-full" aspectRatio="auto">
      <Grid horizontal />
      <Bar dataKey="netPos" fill={CHART.pos} lineCap="round" />
      <Bar dataKey="netNeg" fill={CHART.neg} lineCap="round" />
      <BarXAxis />
      <YAxis formatValue={(v) => formatINRCompact(v)} />
      <ChartTooltip
        rows={(point) => {
          const p = point as unknown as { net: number };
          return [{ label: "Net cash flow", value: formatINR(p.net, { sign: true }), color: p.net >= 0 ? CHART.pos : CHART.neg }];
        }}
      />
    </BarChart>
  );
}
