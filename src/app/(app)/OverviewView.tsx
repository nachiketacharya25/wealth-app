"use client";
import { Plus, Link2 } from "lucide-react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useEffect, useRef } from "react";
import { Tilt } from "@/components/ui/Tilt";
import type { Flow } from "@/components/charts/CashFlowChart";
import type { AllocationItem } from "@/components/charts/AllocationBar";
import { preloadCharts } from "@/components/charts/lazy";
import { AllocationCard } from "@/components/overview/AllocationCard";
import { CashFlowCard, InsightsCard, LiabilityCard, PortfolioCard, RecentTransactionsCard } from "@/components/overview/Cards";
import { NetWorthHero } from "@/components/overview/NetWorthHero";
import { useShell } from "@/components/shell/ShellContext";
import type { TxView } from "@/components/transactions/TransactionRow";
import { Card, EmptyState, ErrorState, PageHeader, Skeleton } from "@/components/ui/primitives";
import { useApi } from "@/lib/api";

interface Overview {
  empty: false;
  netWorth: number;
  assets: number;
  liabilities: number;
  change: { abs: number; pct: number };
  allocation: AllocationItem[];
  liabilityBreakdown: { id: string; label: string; value: number; monthly: number; kind: string }[];
  liabilityTotals: { debt: number; monthly: number; debtToAsset: number; weightedRate: number };
  portfolio: { value: number; invested: number; pnl: number; pnlPct: number; dayChange: number; dayChangePct: number; xirr: number | null; movers: { symbol: string; name: string; dayChange: number; dayChangePct: number; value: number }[] };
  cashflow: Flow[];
  savingsRate: number;
  recent: TxView[];
  insights: { id: string; kind: string; tone: string; title: string; detail: string; basis: string; href?: string }[];
  market: { state: string };
}

export function OverviewView() {
  const shell = useShell();
  const { data, error, mutate } = useApi<Overview | { empty: true }>("/api/v1/overview", {
    refreshInterval: (d) => (d && !d.empty && (d as Overview).market.state === "OPEN" ? 20_000 : 120_000),
  });
  useEffect(() => preloadCharts("netWorth", "cashFlow"), []);

  return (
    <div>
      <PageHeader title="Overview" subtitle="Your net worth, allocation, cash flow and recent activity at a glance." />
      <OverviewBody data={data} error={error} onRetry={() => mutate()} onAddAsset={shell.openAddAsset} />
    </div>
  );
}

function OverviewBody({ data, error, onRetry, onAddAsset }: { data: Overview | { empty: true } | undefined; error: Error | undefined; onRetry: () => void; onAddAsset: () => void }) {
  if (error) return <ErrorState message={error.message} onRetry={onRetry} />;
  if (!data) return <OverviewSkeleton />;
  if (data.empty) {
    return (
      <Card>
        <EmptyState
          title="Your financial command center starts here."
          body="Connect an account or add your first asset to begin tracking your wealth."
          actions={
            <>
              <Link href="/accounts" className="btn btn-primary">
                <Link2 className="size-3.5" /> Connect account
              </Link>
              <button className="btn" onClick={onAddAsset}>
                <Plus className="size-3.5" /> Add asset
              </button>
            </>
          }
        />
      </Card>
    );
  }

  return <OverviewGrid d={data as Overview} />;
}

function OverviewGrid({ d }: { d: Overview }) {
  const gridRef = useRef<HTMLDivElement>(null);

  // Runs once on mount, not on each data refresh.
  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const items = gsap.utils.toArray<HTMLElement>(".reveal-item", gridRef.current);
      gsap.fromTo(
        items,
        { opacity: 0, y: 18, filter: "blur(6px)" },
        // Clear transform/filter afterwards: either would make each cell a containing block for fixed descendants.
        { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.6, ease: "power2.out", stagger: 0.07, delay: 0.05, clearProps: "transform,filter,opacity" },
      );
    },
    { scope: gridRef },
  );

  const cell = (cls: string, node: React.ReactNode, tilt = true) => (
    <div className={`reveal-item ${cls}`}>
      {tilt ? <Tilt max={2.5}>{node}</Tilt> : node}
    </div>
  );
  return (
    <div ref={gridRef} className="grid grid-cols-12 gap-4 lg:gap-5">
      {cell(
        "col-span-12",
        <NetWorthHero netWorth={d.netWorth} assets={d.assets} liabilities={d.liabilities} change={d.change} debtToAsset={d.liabilityTotals.debtToAsset} marketOpen={d.market.state === "OPEN"} />,
        false,
      )}
      {/* Mobile order: net worth → portfolio → transactions → cash flow → the rest */}
      {cell(
        "order-4 col-span-12 lg:order-none lg:col-span-7",
        <AllocationCard items={d.allocation} total={d.assets} netWorth={d.netWorth} liabilities={d.liabilityBreakdown.map((l) => ({ id: l.id, label: l.label, value: l.value }))} />,
        false,
      )}
      {cell("order-5 col-span-12 lg:order-none lg:col-span-5", <LiabilityCard items={d.liabilityBreakdown} totals={d.liabilityTotals} />)}
      {cell("order-1 col-span-12 lg:order-none lg:col-span-7", <PortfolioCard p={d.portfolio} />)}
      {cell("order-3 col-span-12 lg:order-none lg:col-span-5", <CashFlowCard flows={d.cashflow} savingsRate={d.savingsRate} />)}
      {cell("order-2 col-span-12 lg:order-none lg:col-span-7", <RecentTransactionsCard items={d.recent} />)}
      {cell("order-6 col-span-12 lg:order-none lg:col-span-5", <InsightsCard items={d.insights} />)}
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="grid grid-cols-12 gap-5" aria-busy="true" aria-label="Loading overview">
      <Card className="col-span-12 p-7">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="mt-4 h-12 w-80" />
        <Skeleton className="mt-3 h-4 w-48" />
        <Skeleton className="mt-8 h-[260px] w-full" />
      </Card>
      {["lg:col-span-7", "lg:col-span-5", "lg:col-span-7", "lg:col-span-5"].map((span, i) => (
        <Card key={i} className={`col-span-12 p-5 ${span}`}>
          <Skeleton className="h-3 w-28" />
          <Skeleton className="mt-5 h-40 w-full" />
        </Card>
      ))}
    </div>
  );
}
