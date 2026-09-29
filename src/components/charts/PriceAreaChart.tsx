"use client";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatPrice } from "@/lib/format";
import { CHART } from "@/lib/palette";
import { TooltipBox } from "./ChartTooltip";

/** Close-price history for one holding, green when up over the window and red when down. Fills its parent's size. */
export function PriceAreaChart({ symbol, values }: { symbol: string; values: number[] }) {
  const data = values.map((v, i) => ({ i, v }));
  const up = values.length > 1 && values[values.length - 1] >= values[0];
  const color = up ? CHART.pos : CHART.neg;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="hd" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.18} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <YAxis hide domain={["auto", "auto"]} />
        <XAxis hide dataKey="i" />
        <Tooltip isAnimationActive={false} cursor={{ stroke: "rgba(255,255,255,0.2)" }} content={({ active, payload }) => (active && payload?.length ? <TooltipBox title="Close" rows={[{ label: symbol, value: formatPrice(payload[0].payload.v), emphasis: true }]} /> : null)} />
        <Area key={symbol} dataKey="v" type="monotone" stroke={color} strokeWidth={2} fill="url(#hd)" dot={false} animationDuration={500} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
