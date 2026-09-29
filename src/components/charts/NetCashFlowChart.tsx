"use client";
import { LineChart, Line, Grid, XAxis, YAxis, ChartTooltip } from "@/components/charts";
import { ProfitLossLine } from "./profit-loss-line";
import { formatINR, formatINRCompact } from "@/lib/format";
import { CHART } from "@/lib/palette";

/** Monthly net cash flow, green above zero and red below. Fills its parent's size. */
export function NetCashFlowChart({ data }: { data: { label: string; net: number; month: string }[] }) {
  const rows = data.map((d) => ({ ...d, date: new Date(`${d.month}-01T00:00:00Z`) }));
  return (
    <LineChart data={rows} xDataKey="date" className="h-full" aspectRatio="auto">
      <Grid horizontal />
      {/* Invisible series: ProfitLossLine doesn't register a y-domain on its own. */}
      <Line dataKey="net" stroke="transparent" strokeWidth={0} showHighlight={false} />
      <ProfitLossLine dataKey="net" positiveColor={CHART.pos} negativeColor={CHART.neg} strokeWidth={2} />
      <XAxis />
      <YAxis formatValue={(v) => formatINRCompact(v)} />
      <ChartTooltip
        rows={(point) => {
          const p = point as unknown as { net: number };
          return [{ label: "Net cash flow", value: formatINR(p.net, { sign: true }), color: p.net >= 0 ? CHART.pos : CHART.neg }];
        }}
      />
    </LineChart>
  );
}
