"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CHART } from "@/lib/palette";
import { formatINR, formatINRCompact, formatMonth, formatPct } from "@/lib/format";
import { TooltipBox } from "./ChartTooltip";

export interface Flow {
  month: string;
  income: number;
  spend: number;
  emi: number;
  invested: number;
  net: number;
  savingsRate: number;
}

export function CashFlowChart({ flows, height = 220 }: { flows: Flow[]; height?: number }) {
  const data = flows.map((f) => ({ ...f, label: formatMonth(f.month), outflow: f.spend + f.emi }));
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={2} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke={CHART.grid} />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: CHART.axis }} tickMargin={8} />
          <YAxis tickFormatter={(v: number) => formatINRCompact(v)} tickLine={false} axisLine={false} width={56} tickCount={4} />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.03)" }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as (typeof data)[number];
              return (
                <TooltipBox
                  title={p.label}
                  rows={[
                    { label: "Income", value: formatINR(p.income), color: CHART.income },
                    { label: "Spending + EMIs", value: formatINR(p.outflow), color: CHART.spend },
                    { label: "Invested", value: formatINR(p.invested) },
                    { label: "Savings rate", value: formatPct(p.savingsRate, { dp: 0 }), emphasis: true },
                  ]}
                />
              );
            }}
          />
          <Bar dataKey="income" name="Income" fill={CHART.income} radius={[4, 4, 0, 0]} maxBarSize={18} animationDuration={600} />
          <Bar dataKey="outflow" name="Spending + EMIs" fill={CHART.spend} radius={[4, 4, 0, 0]} maxBarSize={18} animationDuration={600} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
