"use client";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDate, formatINR, formatINRCompact } from "@/lib/format";
import { CHART } from "@/lib/palette";
import { TooltipBox } from "./ChartTooltip";

/** Portfolio value vs amount invested over time. Fills its parent's size. */
export function PortfolioValueChart({ series }: { series: { t: string; value: number; invested: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={series.map((s) => ({ ...s, ts: Date.parse(s.t) }))} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={CHART.grid} />
        <XAxis dataKey="ts" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={(v: number) => new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "Asia/Kolkata" }).format(v)} tickLine={false} axisLine={{ stroke: CHART.axis }} minTickGap={40} tickMargin={8} />
        <YAxis orientation="right" tickFormatter={(v: number) => formatINRCompact(v)} tickLine={false} axisLine={false} width={60} domain={["auto", "auto"]} tickCount={5} />
        <Tooltip
          isAnimationActive={false}
          cursor={{ stroke: "rgba(255,255,255,0.25)" }}
          content={({ active: a, payload }) => {
            if (!a || !payload?.length) return null;
            const p = payload[0].payload as { ts: number; value: number; invested: number };
            return (
              <TooltipBox
                title={formatDate(new Date(p.ts).toISOString())}
                rows={[
                  { label: "Current value", value: formatINR(p.value), color: CHART.assets, emphasis: true },
                  { label: "Invested", value: formatINR(p.invested), color: CHART.liabilities },
                  { label: "Unrealised P&L", value: formatINR(p.value - p.invested, { sign: true }) },
                ]}
              />
            );
          }}
        />
        <Line type="monotone" dataKey="invested" stroke={CHART.liabilities} strokeWidth={1.5} dot={false} animationDuration={600} />
        <Line type="monotone" dataKey="value" stroke={CHART.assets} strokeWidth={2} dot={false} animationDuration={700} />
      </LineChart>
    </ResponsiveContainer>
  );
}
