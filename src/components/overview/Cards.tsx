"use client";
import { AlertTriangle, ArrowUpRight, Flag, Info } from "lucide-react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useRef } from "react";
import type { Flow } from "@/components/charts/CashFlowChart";
import { CashFlowChart } from "@/components/charts/lazy";
import { Legend } from "@/components/charts/Legend";
import { TransactionRowCompact, type TxView } from "@/components/transactions/TransactionRow";
import { Card, CardHeader, Delta, Metric, TextLink } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { formatINR, formatINRCompact, formatPct } from "@/lib/format";
import { CHART } from "@/lib/palette";

export function LiabilityCard({ items, totals }: { items: { id: string; label: string; value: number; monthly: number; kind: string }[]; totals: { debt: number; monthly: number; debtToAsset: number; weightedRate: number } }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  const listRef = useRef<HTMLUListElement>(null);

  useGSAP(
    () => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const bars = gsap.utils.toArray<HTMLElement>(".liability-bar", listRef.current);
      bars.forEach((el, idx) => {
        gsap.fromTo(el, { width: "0%" }, { width: el.dataset.pct, duration: reduce ? 0 : 0.7, delay: reduce ? 0 : idx * 0.06, ease: "power2.out" });
      });
    },
    { scope: listRef, dependencies: [items.map((i) => `${i.id}:${i.value}`).join("|")] },
  );

  return (
    <Card className="flex h-full flex-col">
      <CardHeader title="Liabilities" subtitle={`${formatINR(totals.debt)} outstanding`} action={<TextLink href="/liabilities">Details</TextLink>} />
      <div className="grid grid-cols-3 gap-4 px-5 pt-4">
        <Metric size="sm" label="Monthly EMIs" value={<span className="num">{formatINRCompact(totals.monthly)}</span>} />
        <Metric size="sm" label="Avg. rate" value={<span className="num">{formatPct(totals.weightedRate, { dp: 2 })}</span>} />
        <Metric size="sm" label="Debt / assets" value={<span className="num">{formatPct(totals.debtToAsset, { dp: 1 })}</span>} />
      </div>
      <ul ref={listRef} className="mt-4 flex-1 space-y-3 px-5 pb-5">
        {items.map((i) => (
          <li key={i.id}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
              <span className="truncate text-ink-2">{i.label}</span>
              <span className="num font-semibold text-ink">{formatINR(i.value)}</span>
            </div>
            <div className="h-1.5 rounded-full bg-surface-3">
              <div className="liability-bar h-full rounded-full" style={{ background: CHART.liabilities }} data-pct={`${(i.value / max) * 100}%`} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function PortfolioCard({ p }: { p: { value: number; invested: number; pnl: number; pnlPct: number; dayChange: number; dayChangePct: number; xirr: number | null; movers: { symbol: string; name: string; dayChange: number; dayChangePct: number }[] } }) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader title="Portfolio performance" subtitle="Stocks, ETFs & mutual funds" action={<TextLink href="/investments">Holdings</TextLink>} />
      <div className="grid grid-cols-2 gap-5 px-5 pt-4 sm:grid-cols-4 lg:grid-cols-2">
        <Metric size="lg" label="Current value" value={<span className="num">{formatINRCompact(p.value)}</span>} />
        <Metric label="Invested" value={<span className="num">{formatINRCompact(p.invested)}</span>} />
        <Metric label="Total returns" value={<Delta value={p.pnl} compact />} delta={<Delta pct={p.pnlPct} />} />
        <Metric label="XIRR" value={<span className="num">{p.xirr === null ? "—" : formatPct(p.xirr, { dp: 1 })}</span>} hint="annualized, money-weighted" />
      </div>
      <div className="mt-5 flex-1 border-t border-line px-5 py-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="eyebrow">Today&apos;s movers</span>
          <span className="text-xs">
            <span className="text-ink-3">Day P&amp;L </span>
            <Delta value={p.dayChange} pct={p.dayChangePct} className="font-semibold" />
          </span>
        </div>
        <ul>
          {p.movers.map((m) => (
            <li key={m.symbol} className="flex items-center justify-between gap-3 border-b border-line py-2.5 text-[13px] last:border-0">
              <span className="min-w-0">
                <span className="font-mono text-[12px] font-medium text-ink">{m.symbol}</span>
                <span className="ml-2 truncate text-xs text-ink-3">{m.name}</span>
              </span>
              <Delta value={m.dayChange} pct={m.dayChangePct} className="font-medium" />
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

export function CashFlowCard({ flows, savingsRate }: { flows: Flow[]; savingsRate: number }) {
  const cur = flows[flows.length - 1];
  return (
    <Card className="flex h-full flex-col">
      <CardHeader title="Cash flow" subtitle={`Avg. savings rate ${formatPct(savingsRate, { dp: 0 })} (last 5 full months)`} action={<TextLink href="/analytics">Analytics</TextLink>} />
      <div className="px-5 pt-3">
        <Legend items={[{ label: "Income", color: CHART.income }, { label: "Spending + EMIs", color: CHART.spend }]} />
      </div>
      <div className="flex-1 px-3 pt-2">
        <CashFlowChart flows={flows} height={200} />
      </div>
      <div className="grid grid-cols-3 gap-4 border-t border-line px-5 py-3.5">
        <div>
          <div className="eyebrow">This month in</div>
          <div className="type-value mt-1 text-[15px]">{formatINRCompact(cur.income)}</div>
        </div>
        <div>
          <div className="eyebrow">This month out</div>
          <div className="type-value mt-1 text-[15px]">{formatINRCompact(cur.spend + cur.emi)}</div>
        </div>
        <div>
          <div className="eyebrow">Invested</div>
          <div className="type-value mt-1 text-[15px]">{formatINRCompact(cur.invested)}</div>
        </div>
      </div>
    </Card>
  );
}

export function InsightsCard({ items }: { items: { id: string; kind: string; tone: string; title: string; detail: string; basis: string; href?: string }[] }) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader title="Things to know" subtitle="Observations from your data, not advice" />
      <ul className="flex-1 px-2 pb-3 pt-2">
        {items.length === 0 && <li className="px-3 py-6 text-sm text-ink-3">Nothing unusual right now.</li>}
        {items.map((i) => {
          const Icon = i.tone === "attention" ? AlertTriangle : i.kind === "milestone" ? Flag : Info;
          const body = (
            <div className="flex gap-3 rounded-md px-3 py-2.5 transition-colors group-hover:bg-surface-2">
              <Icon className={cn("mt-0.5 size-3.5 shrink-0", i.tone === "attention" ? "text-warn" : i.tone === "positive" ? "text-pos" : "text-ink-3")} aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2 text-[13.5px] font-medium text-ink">
                  {i.title}
                  {i.href && <ArrowUpRight className="size-3.5 shrink-0 text-ink-3 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />}
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-3">{i.detail}</p>
                <p className="mt-1 text-[10.5px] text-ink-3/80" title="How this was calculated">Basis: {i.basis}</p>
              </div>
            </div>
          );
          return (
            <li key={i.id} className="group">
              {i.href ? <Link href={i.href}>{body}</Link> : body}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function RecentTransactionsCard({ items }: { items: TxView[] }) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader title="Recent transactions" subtitle="Bank, UPI and cards" action={<TextLink href="/transactions">View all</TextLink>} />
      <div className="divide-y divide-line px-5 pb-2 pt-1">
        {items.map((t) => (
          <TransactionRowCompact key={t.id} t={t} />
        ))}
      </div>
    </Card>
  );
}
