"use client";
import dynamic from "next/dynamic";
import type { CashFlowChart as CashFlowChartImpl } from "./CashFlowChart";
import type { NetWorthChart as NetWorthChartImpl } from "./NetWorthChart";
import { Skeleton } from "@/components/ui/primitives";

/**
 * Recharts is the largest library on the dashboard (~110 KB gzipped), and every chart renders
 * only after its data arrives. So chart code loads on demand, and pages call `preloadCharts` on
 * mount so the download runs in parallel with the data request rather than after it.
 */
const load = {
  netWorth: () => import("./NetWorthChart"),
  cashFlow: () => import("./CashFlowChart"),
  netCashFlow: () => import("./NetCashFlowChart"),
  portfolioValue: () => import("./PortfolioValueChart"),
  price: () => import("./PriceAreaChart"),
  debtTimeline: () => import("./DebtTimelineChart"),
};

export function preloadCharts(...charts: (keyof typeof load)[]) {
  for (const c of charts) void load[c]();
}

const fill = () => <Skeleton className="h-full w-full" />;

// These size themselves from their parent.
export const NetCashFlowChart = dynamic(() => load.netCashFlow().then((m) => m.NetCashFlowChart), { ssr: false, loading: fill });
export const PortfolioValueChart = dynamic(() => load.portfolioValue().then((m) => m.PortfolioValueChart), { ssr: false, loading: fill });
export const PriceAreaChart = dynamic(() => load.price().then((m) => m.PriceAreaChart), { ssr: false, loading: fill });
export const DebtTimelineChart = dynamic(() => load.debtTimeline().then((m) => m.DebtTimelineChart), { ssr: false, loading: fill });

// These take an explicit height, so reserve it while the code loads to avoid a layout shift.
const NetWorthChartLazy = dynamic(() => load.netWorth().then((m) => m.NetWorthChart), { ssr: false, loading: fill });
const CashFlowChartLazy = dynamic(() => load.cashFlow().then((m) => m.CashFlowChart), { ssr: false, loading: fill });

export function NetWorthChart(props: React.ComponentProps<typeof NetWorthChartImpl> & { height: number }) {
  return (
    <div style={{ height: props.height }}>
      <NetWorthChartLazy {...props} />
    </div>
  );
}

export function CashFlowChart(props: React.ComponentProps<typeof CashFlowChartImpl> & { height: number }) {
  return (
    <div style={{ height: props.height }}>
      <CashFlowChartLazy {...props} />
    </div>
  );
}
