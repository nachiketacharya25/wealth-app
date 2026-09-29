"use client";
import { AreaChart, Area, ChartTooltip } from "@/components/charts";
import { formatPrice } from "@/lib/format";
import { CHART } from "@/lib/palette";

/** Close-price history for one holding, green when up over the window and red when down. Fills its parent's size. */
export function PriceAreaChart({ symbol, values }: { symbol: string; values: number[] }) {
  const data = values.map((v, i) => ({ i, v }));
  const up = values.length > 1 && values[values.length - 1] >= values[0];
  const color = up ? CHART.pos : CHART.neg;
  return (
    <AreaChart key={symbol} data={data} xDataKey="i" className="h-full" aspectRatio="auto" yDomainFromZero={false} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
      <Area dataKey="v" stroke={color} fill={color} strokeWidth={2} fillOpacity={0.18} gradientToOpacity={0} />
      <ChartTooltip
        showDatePill={false}
        rows={(point) => {
          const p = point as unknown as { v: number };
          return [{ label: symbol, value: formatPrice(p.v), color }];
        }}
      />
    </AreaChart>
  );
}
