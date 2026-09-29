"use client";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatINR, formatINRCompact } from "@/lib/format";
import { CHART } from "@/lib/palette";
import { TooltipBox } from "./ChartTooltip";

/** Monthly net cash flow, green above zero and red below. Fills its parent's size. */
export function NetCashFlowChart({ data }: { data: { label: string; net: number; month: string }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={CHART.grid} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={12} />
        <YAxis tickFormatter={(v: number) => formatINRCompact(v)} tickLine={false} axisLine={false} width={68} tickCount={4} />
        <ReferenceLine y={0} stroke="rgba(255,255,255,0.18)" />
        <Tooltip isAnimationActive={false} cursor={{ fill: "rgba(255,255,255,0.03)" }} content={({ active, payload }) => (active && payload?.length ? <TooltipBox title={payload[0].payload.label} rows={[{ label: "Net cash flow", value: formatINR(payload[0].payload.net, { sign: true }), emphasis: true }]} /> : null)} />
        <Bar dataKey="net" radius={[4, 4, 4, 4]} maxBarSize={18} animationDuration={600}>
          {data.map((d) => (
            <Cell key={d.month} fill={d.net >= 0 ? CHART.pos : CHART.neg} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
