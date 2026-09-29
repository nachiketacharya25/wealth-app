"use client";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatDate, formatINR, formatINRCompact } from "@/lib/format";
import { CHART } from "@/lib/palette";
import { TooltipBox } from "./ChartTooltip";

/** Stacked projected outstanding per loan. Fills its parent's size. */
export function DebtTimelineChart({ points, series, colors }: { points: { t: string; values: Record<string, number> }[]; series: { id: string; label: string }[]; colors: Record<string, string> }) {
  const chartData = points.map((p) => ({ ts: Date.parse(p.t), ...p.values }));
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={CHART.grid} />
        <XAxis dataKey="ts" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={(v: number) => String(new Date(v).getUTCFullYear())} tickLine={false} axisLine={{ stroke: CHART.axis }} minTickGap={36} tickMargin={8} />
        <YAxis orientation="right" tickFormatter={(v: number) => formatINRCompact(v)} tickLine={false} axisLine={false} width={60} tickCount={5} />
        <Tooltip
          isAnimationActive={false}
          cursor={{ stroke: "rgba(255,255,255,0.25)" }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const p = payload[0].payload as Record<string, number>;
            return (
              <TooltipBox
                title={formatDate(new Date(p.ts).toISOString())}
                rows={[
                  ...series.map((s) => ({ label: s.label, value: formatINR(p[s.id] ?? 0), color: colors[s.id] })),
                  { label: "Total", value: formatINR(series.reduce((sum, s) => sum + (p[s.id] ?? 0), 0)), emphasis: true },
                ]}
              />
            );
          }}
        />
        {series.map((s) => (
          <Area key={s.id} type="monotone" dataKey={s.id} stackId="1" stroke={colors[s.id]} strokeWidth={1.5} fill={colors[s.id]} fillOpacity={0.12} animationDuration={700} />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}
