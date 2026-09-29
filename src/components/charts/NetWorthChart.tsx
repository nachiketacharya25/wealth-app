"use client";
import { useMemo } from "react";
import { Area, AreaChart, CartesianGrid, Line, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CHART } from "@/lib/palette";
import { formatINR, formatINRCompact } from "@/lib/format";
import { TooltipBox } from "./ChartTooltip";

export interface NWPoint {
  t: string;
  netWorth: number;
  assets: number;
  liabilities: number;
}

const tickFmt = (range: string) => {
  const opts: Intl.DateTimeFormatOptions =
    range === "1D"
      ? { hour: "numeric", minute: "2-digit", hour12: true }
      : range === "1W"
        ? { weekday: "short", day: "numeric" }
        : range === "5Y" || range === "ALL"
          ? { month: "short", year: "2-digit" }
          : { day: "numeric", month: "short" };
  const f = new Intl.DateTimeFormat("en-IN", { ...opts, timeZone: "Asia/Kolkata" });
  return (ts: number) => f.format(new Date(ts));
};

const tooltipDate = (range: string) => {
  const f = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    ...(range === "1D" || range === "1W" ? { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true } : { day: "numeric", month: "short", year: "numeric" }),
  });
  return (ts: number) => f.format(new Date(ts));
};

export function NetWorthChart({
  points,
  range,
  overlays,
  milestones,
  height = 280,
}: {
  points: NWPoint[];
  range: string;
  overlays: { assets: boolean; liabilities: boolean };
  milestones: { t: string; label: string; value: number }[];
  height?: number;
}) {
  const data = useMemo(() => points.map((p) => ({ ...p, ts: Date.parse(p.t) })), [points]);
  const fmtTick = useMemo(() => tickFmt(range), [range]);
  const fmtTip = useMemo(() => tooltipDate(range), [range]);
  const up = data.length > 1 && data[data.length - 1].netWorth >= data[0].netWorth;

  return (
    <div style={{ height }} className="w-full" role="img" aria-label={`Net worth over ${range}: from ${formatINR(data[0]?.netWorth ?? 0)} to ${formatINR(data.at(-1)?.netWorth ?? 0)}`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="nwFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART.netWorth} stopOpacity={0.22} />
              <stop offset="60%" stopColor={CHART.netWorthDeep} stopOpacity={0.05} />
              <stop offset="100%" stopColor={CHART.netWorthDeep} stopOpacity={0} />
            </linearGradient>
            <linearGradient id="nwStroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={CHART.netWorthDeep} />
              <stop offset="55%" stopColor={CHART.netWorth} />
              <stop offset="100%" stopColor="#fff1cf" />
            </linearGradient>
            <filter id="nwGlow" x="-10%" y="-40%" width="120%" height="180%">
              <feGaussianBlur stdDeviation="5" />
            </filter>
          </defs>
          <CartesianGrid vertical={false} stroke={CHART.grid} />
          <XAxis
            dataKey="ts"
            type="number"
            scale="time"
            domain={["dataMin", "dataMax"]}
            tickFormatter={fmtTick}
            tickLine={false}
            axisLine={{ stroke: CHART.axis }}
            minTickGap={48}
            tickMargin={8}
          />
          <YAxis
            orientation="right"
            tickFormatter={(v: number) => formatINRCompact(v)}
            tickLine={false}
            axisLine={false}
            width={64}
            domain={["auto", "auto"]}
            tickCount={5}
          />
          <Tooltip
            cursor={{ stroke: "rgba(255,255,255,0.25)", strokeWidth: 1 }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as NWPoint & { ts: number };
              const rows: { label: string; value: string; color?: string; emphasis?: boolean }[] = [{ label: "Net worth", value: formatINR(p.netWorth), color: CHART.netWorth, emphasis: true }];
              if (overlays.assets) rows.push({ label: "Assets", value: formatINR(p.assets), color: CHART.assets, emphasis: false });
              if (overlays.liabilities) rows.push({ label: "Liabilities", value: formatINR(p.liabilities), color: CHART.liabilities, emphasis: false });
              const first = data[0];
              const diff = p.netWorth - first.netWorth;
              rows.push({ label: "Since start of range", value: formatINR(diff, { sign: true }), color: undefined, emphasis: false });
              return <TooltipBox title={fmtTip(p.ts)} rows={rows} />;
            }}
          />
          {overlays.assets && <Line type="monotone" dataKey="assets" stroke={CHART.assets} strokeWidth={1.5} dot={false} strokeLinecap="round" animationDuration={500} />}
          {overlays.liabilities && <Line type="monotone" dataKey="liabilities" stroke={CHART.liabilities} strokeWidth={1.5} dot={false} strokeLinecap="round" animationDuration={500} />}
          {/* soft golden glow beneath the line */}
          <Line type="monotone" dataKey="netWorth" stroke={CHART.netWorth} strokeWidth={6} strokeOpacity={0.35} dot={false} activeDot={false} style={{ filter: "url(#nwGlow)" }} animationDuration={900} isAnimationActive />
          <Area
            type="monotone"
            dataKey="netWorth"
            stroke="url(#nwStroke)"
            strokeWidth={2.25}
            fill="url(#nwFill)"
            dot={(props: { cx?: number; cy?: number; index?: number }) =>
              props.index === data.length - 1 && props.cx !== undefined && props.cy !== undefined ? (
                <g key="live">
                  <circle cx={props.cx} cy={props.cy} r={4} fill="#fff1cf" stroke={CHART.surface} strokeWidth={2} />
                  <circle cx={props.cx} cy={props.cy} r={4} fill="none" stroke="#f0d9a4" strokeWidth={1.5}>
                    <animate attributeName="r" from="4" to="14" dur="2s" repeatCount="indefinite" />
                    <animate attributeName="opacity" from="0.8" to="0" dur="2s" repeatCount="indefinite" />
                  </circle>
                </g>
              ) : (
                <g key={`d${props.index}`} />
              )
            }
            activeDot={{ r: 4, fill: up ? CHART.pos : CHART.neg, stroke: CHART.surface, strokeWidth: 2 }}
            animationDuration={1100}
            animationEasing="ease-out"
          />
          {milestones.map((m) => (
            <ReferenceDot key={m.t} x={Date.parse(m.t)} y={m.value} r={4} fill="#f0d9a4" stroke={CHART.surface} strokeWidth={2} ifOverflow="extendDomain">
              <title>{m.label}</title>
            </ReferenceDot>
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
