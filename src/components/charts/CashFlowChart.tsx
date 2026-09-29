"use client";
import { BarChart, Bar, BarXAxis, Grid, YAxis, ChartTooltip } from "@/components/charts";
import { CHART } from "@/lib/palette";
import { formatINR, formatINRCompact, formatMonth, formatPct } from "@/lib/format";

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
      <BarChart data={data} xDataKey="label" className="h-full" aspectRatio="auto">
        <Grid horizontal />
        <Bar dataKey="income" fill={CHART.income} lineCap="round" />
        <Bar dataKey="outflow" fill={CHART.spend} lineCap="round" />
        <BarXAxis />
        <YAxis formatValue={(v) => formatINRCompact(v)} />
        <ChartTooltip
          rows={(point) => {
            const p = point as unknown as (typeof data)[number];
            return [
              { label: "Income", value: formatINR(p.income), color: CHART.income },
              { label: "Spending + EMIs", value: formatINR(p.outflow), color: CHART.spend },
              { label: "Invested", value: formatINR(p.invested), color: CHART.ink3 },
              { label: "Savings rate", value: formatPct(p.savingsRate, { dp: 0 }), color: CHART.gold },
            ];
          }}
        />
      </BarChart>
    </div>
  );
}
