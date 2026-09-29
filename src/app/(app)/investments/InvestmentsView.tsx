"use client";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Legend } from "@/components/charts/Legend";
import { PortfolioValueChart, PriceAreaChart, preloadCharts } from "@/components/charts/lazy";
import { Sparkline } from "@/components/charts/Sparkline";
import { HoldingsCarousel } from "@/components/investments/HoldingsCarousel";
import { Card, CardHeader, Delta, DemoBadge, ErrorState, Metric, Notice, PageHeader, Segmented, Skeleton } from "@/components/ui/primitives";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { useApi } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate, formatINR, formatINRCompact, formatPct, formatPrice, formatUnits } from "@/lib/format";
import { CHART, SERIES } from "@/lib/palette";

interface Position {
  holdingId: string;
  symbol: string;
  name: string;
  exchange: string;
  isin?: string;
  assetClass: "EQUITY" | "ETF" | "MUTUAL_FUND";
  sector: string;
  quantity: number;
  avgCost: number;
  price: number;
  invested: number;
  value: number;
  pnl: number;
  pnlPct: number;
  dayChange: number;
  dayChangePct: number;
  weight: number;
  xirr: number | null;
  firstBuy: string;
  lots: number;
}
interface Group {
  name: string;
  value: number;
  weight: number;
}
interface Portfolio {
  positions: Position[];
  totals: { invested: number; value: number; pnl: number; pnlPct: number; dayChange: number; dayChangePct: number; xirr: number | null; cagr: number | null; holdingYears: number };
  byClass: Group[];
  bySector: Group[];
  byFundCategory: Group[];
  concentration: { hhi: number; effectiveN: number; top1: number; top5: number };
  largest: { symbol: string; name: string; weight: number; value: number }[];
  series: { t: string; value: number; invested: number }[];
  sparks: Record<string, number[]>;
  market: { state: string; note: string };
}

type Tab = "EQUITY" | "MUTUAL_FUND" | "ETF";
type SortKey = "name" | "value" | "pnl" | "pnlPct" | "dayChangePct" | "weight" | "xirr";

export function InvestmentsView() {
  const { data, error, mutate } = useApi<Portfolio>("/api/v1/portfolio", { refreshInterval: (d) => (d?.market.state === "OPEN" ? 20_000 : 0) });
  useEffect(() => preloadCharts("portfolioValue", "price"), []);
  const [tab, setTab] = useState<Tab>("EQUITY");
  const [active, setActive] = useState<string | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "value", dir: -1 });

  const rows = useMemo(() => {
    if (!data) return [];
    const list = data.positions.filter((p) => p.assetClass === tab);
    return [...list].sort((a, b) => {
      const av = a[sort.key] ?? -Infinity;
      const bv = b[sort.key] ?? -Infinity;
      return (typeof av === "string" ? String(av).localeCompare(String(bv)) : (av as number) - (bv as number)) * sort.dir;
    });
  }, [data, tab, sort]);

  const header = (
    <PageHeader
      title="Investments"
      subtitle={
        <span className="flex flex-wrap items-center gap-2">
          Stocks, ETFs and mutual funds from connected accounts <DemoBadge label="Simulated prices" />
        </span>
      }
    />
  );
  if (error)
    return (
      <div>
        {header}
        <ErrorState message={error.message} onRetry={() => mutate()} />
      </div>
    );
  if (!data)
    return (
      <div>
        {header}
        <InvestSkeleton />
      </div>
    );

  const t = data.totals;
  const selected = data.positions.find((p) => p.symbol === (active ?? rows[0]?.symbol));
  const counts = { EQUITY: 0, MUTUAL_FUND: 0, ETF: 0 } as Record<Tab, number>;
  for (const p of data.positions) counts[p.assetClass]++;

  return (
    <ScrollReveal>
      {header}

      <Card className="mb-5 grid grid-cols-2 gap-6 p-5 md:grid-cols-3 2xl:grid-cols-6">
        <Metric size="lg" label="Current value" value={<span className="num">{formatINR(t.value)}</span>} />
        <Metric label="Total invested" value={<span className="num">{formatINR(t.invested)}</span>} />
        <Metric size="lg" label="Total returns" value={<Delta value={t.pnl} />} delta={<Delta pct={t.pnlPct} />} />
        <Metric label="Today's P&L" value={<Delta value={t.dayChange} />} delta={<Delta pct={t.dayChangePct} />} hint={data.market.state === "OPEN" ? "Market open" : "Market closed"} />
        <Metric label="XIRR" value={<span className="num">{t.xirr === null ? "—" : formatPct(t.xirr, { dp: 2 })}</span>} hint="Money-weighted, annualized" />
        <Metric label="CAGR" value={<span className="num">{t.cagr === null ? "—" : formatPct(t.cagr, { dp: 2 })}</span>} hint={`Over ${t.holdingYears.toFixed(1)} yr avg. holding`} />
      </Card>

      <Card className="mb-5 overflow-hidden">
        <CardHeader title="Largest holdings" subtitle="Drag, use arrow keys, or click a card to inspect it below" />
        <div className="px-2 pb-4 pt-2">
          <HoldingsCarousel
            items={[...data.positions].sort((a, b) => b.value - a.value).slice(0, 9)}
            sparks={data.sparks}
            onSelect={(h) => {
              setTab(h.assetClass);
              setActive(h.symbol);
            }}
          />
        </div>
      </Card>

      <div className="mb-5 grid grid-cols-12 gap-5">
        <Card className="col-span-12 xl:col-span-8">
          <CardHeader title="Value vs amount invested" subtitle="Past 12 months, weekly" action={<Legend items={[{ label: "Current value", color: CHART.assets }, { label: "Invested", color: CHART.liabilities }]} />} />
          <div className="h-[240px] px-3 pb-3 pt-3">
            <PortfolioValueChart series={data.series} />
          </div>
        </Card>
        <Card className="col-span-12 xl:col-span-4">
          <CardHeader title="Concentration" subtitle="How spread out your holdings are" />
          <div className="grid grid-cols-2 gap-5 px-5 py-4">
            <Metric label="Largest holding" value={<span className="num">{formatPct(data.concentration.top1, { dp: 1 })}</span>} hint={data.largest[0]?.name} />
            <Metric label="Top 5 holdings" value={<span className="num">{formatPct(data.concentration.top5, { dp: 1 })}</span>} />
            <Metric label="Effective positions" value={<span className="num">{data.concentration.effectiveN.toFixed(1)}</span>} hint={`of ${data.positions.length} held`} />
            <Metric label="HHI" value={<span className="num">{data.concentration.hhi.toFixed(3)}</span>} hint="0 = diffuse · 1 = single" />
          </div>
          <Notice className="px-5 pb-4">Effective positions = 1 ÷ Σ(weight²): the number of equal-sized holdings with the same concentration. Descriptive only.</Notice>
        </Card>
      </div>

      <Card className="mb-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
          <Segmented<Tab>
            label="Holding type"
            value={tab}
            onChange={(v) => {
              setTab(v);
              setActive(null);
            }}
            options={[
              { value: "EQUITY", label: `Stocks · ${counts.EQUITY}` },
              { value: "MUTUAL_FUND", label: `Mutual funds · ${counts.MUTUAL_FUND}` },
              { value: "ETF", label: `ETFs · ${counts.ETF}` },
            ]}
          />
          <span className="text-xs text-ink-3">Hover a holding to see its price history</span>
        </div>
        <div className="grid grid-cols-12 gap-0">
          <div className="col-span-12 overflow-x-auto 2xl:col-span-8">
            <HoldingTable rows={rows} tab={tab} sort={sort} onSort={(key) => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : -1 }))} active={selected?.symbol ?? null} onActive={setActive} sparks={data.sparks} />
          </div>
          <div className="col-span-12 border-t border-line p-5 2xl:col-span-4 2xl:border-l 2xl:border-t-0">{selected && <HoldingDetail p={selected} spark={data.sparks[selected.symbol] ?? []} />}</div>
        </div>
      </Card>

      <div className="grid grid-cols-12 gap-5">
        <Card className="col-span-12 lg:col-span-4">
          <CardHeader title="Asset allocation" subtitle="Within investments" />
          <BarList items={data.byClass} colorFor={(name) => SERIES[CLASS_SLOT[name] ?? 0]} />
        </Card>
        <Card className="col-span-12 lg:col-span-4">
          <CardHeader title="Sector allocation" subtitle="Stocks & ETFs" />
          <BarList items={data.bySector} />
        </Card>
        <Card className="col-span-12 lg:col-span-4">
          <CardHeader title="Fund categories" subtitle="Mutual funds" />
          <BarList items={data.byFundCategory} />
        </Card>
      </div>

      <Notice className="mt-6">
        Figures are calculated from your holdings and simulated demo prices. They describe your portfolio and are not recommendations to buy, sell or hold any security. {data.market.note}
      </Notice>
    </ScrollReveal>
  );
}

/** Fixed colour per class (colour follows the entity, never its rank). */
const CLASS_SLOT: Record<string, number> = { Stocks: 0, "Mutual funds": 1, ETFs: 2 };

function BarList({ items, colorFor }: { items: Group[]; colorFor?: (name: string) => string }) {
  const max = Math.max(...items.map((i) => i.weight), 0.0001);
  return (
    <ul className="space-y-3 px-5 pb-5 pt-4">
      {items.map((i) => (
        <li key={i.name}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[12.5px]">
            <span className="flex items-center gap-2 truncate text-ink-2">
              {colorFor && <span className="size-2 rounded-[2px]" style={{ background: colorFor(i.name) }} aria-hidden />}
              {i.name}
            </span>
            <span className="num shrink-0 font-semibold text-ink">
              {formatPct(i.weight, { dp: 1 })} <span className="ml-1 font-normal text-ink-3">{formatINRCompact(i.value)}</span>
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-surface-3">
            <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${(i.weight / max) * 100}%`, background: colorFor ? colorFor(i.name) : SERIES[0] }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Th({ children, k, sort, onSort, className }: { children: React.ReactNode; k?: SortKey; sort: { key: SortKey; dir: 1 | -1 }; onSort: (k: SortKey) => void; className?: string }) {
  const active = k && sort.key === k;
  return (
    <th scope="col" className={cn("whitespace-nowrap px-3 py-3 text-right uppercase text-ink-3 first:pl-5 first:text-left", className)} aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
      {k ? (
        <button onClick={() => onSort(k)} className={cn("inline-flex items-center gap-1 uppercase tracking-[inherit] hover:text-ink-2", active && "text-ink-2")}>
          {children}
          {active && (sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
        </button>
      ) : (
        children
      )}
    </th>
  );
}

function HoldingTable({ rows, tab, sort, onSort, active, onActive, sparks }: { rows: Position[]; tab: Tab; sort: { key: SortKey; dir: 1 | -1 }; onSort: (k: SortKey) => void; active: string | null; onActive: (s: string) => void; sparks: Record<string, number[]> }) {
  const mf = tab === "MUTUAL_FUND";
  return (
    <table className="w-full min-w-[860px] border-collapse text-[13px]">
      <thead className="border-b border-line">
        <tr>
          <Th k="name" sort={sort} onSort={onSort}>{mf ? "Fund" : tab === "ETF" ? "ETF" : "Stock"}</Th>
          <Th sort={sort} onSort={onSort}>{mf ? "Units" : "Qty"}</Th>
          <Th sort={sort} onSort={onSort}>{mf ? "Avg NAV" : "Avg price"}</Th>
          <Th sort={sort} onSort={onSort}>{mf ? "NAV" : "LTP"}</Th>
          <Th sort={sort} onSort={onSort}>Invested</Th>
          <Th k="value" sort={sort} onSort={onSort}>Current</Th>
          <Th k="pnl" sort={sort} onSort={onSort}>P&amp;L</Th>
          {mf ? <Th k="xirr" sort={sort} onSort={onSort}>XIRR</Th> : <Th k="dayChangePct" sort={sort} onSort={onSort}>Today</Th>}
          <Th sort={sort} onSort={onSort} className="pr-5">90 days</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((p) => {
          const on = active === p.symbol;
          return (
            <tr
              key={p.holdingId}
              onMouseEnter={() => onActive(p.symbol)}
              onFocus={() => onActive(p.symbol)}
              tabIndex={0}
              className={cn("cursor-default border-b border-line transition-colors last:border-0", on ? "bg-surface-2" : "hover:bg-surface-2/60")}
            >
              <td className="max-w-[260px] py-3 pl-5 pr-3">
                <div className="truncate font-medium text-ink">{p.name}</div>
                <div className="mt-0.5 font-mono text-[10.5px] text-ink-3">
                  {mf ? p.sector : `${p.exchange}: ${p.symbol}`}
                </div>
              </td>
              <td className="num px-3 text-right text-ink-2">{formatUnits(p.quantity, mf ? 3 : 0)}</td>
              <td className="num px-3 text-right text-ink-2">{formatPrice(p.avgCost)}</td>
              <td className="num px-3 text-right text-ink">{formatPrice(p.price)}</td>
              <td className="num px-3 text-right text-ink-2">{formatINR(p.invested)}</td>
              <td className="num px-3 text-right font-semibold text-ink">{formatINR(p.value)}</td>
              <td className="px-3 text-right">
                <Delta value={p.pnl} className="justify-end font-semibold" />
                <div className="text-[11px]"><Delta pct={p.pnlPct} /></div>
              </td>
              <td className="px-3 text-right">
                {mf ? (
                  <span className="num text-ink-2">{p.xirr === null ? "—" : formatPct(p.xirr, { dp: 1 })}</span>
                ) : (
                  <>
                    <Delta value={p.dayChange} className="justify-end font-medium" />
                    <div className="text-[11px]"><Delta pct={p.dayChangePct} /></div>
                  </>
                )}
              </td>
              <td className="py-2 pl-3 pr-5 text-right">
                <Sparkline values={sparks[p.symbol] ?? []} highlight={on} className="ml-auto" />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function HoldingDetail({ p, spark }: { p: Position; spark: number[] }) {
  return (
    <div className="grid gap-x-8 md:grid-cols-2 2xl:block">
      <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="type-card-title truncate">{p.name}</div>
          <div className="mt-0.5 font-mono text-[11px] text-ink-3">
            {p.exchange === "AMFI" ? "AMFI" : `${p.exchange}: ${p.symbol}`}
            {p.isin ? ` · ${p.isin}` : ""}
          </div>
        </div>
        <div className="text-right">
          <div className="type-value">{formatPrice(p.price)}</div>
          <Delta pct={p.dayChangePct} className="text-xs font-medium" />
        </div>
      </div>
      <div className="mt-3 h-[140px]" role="img" aria-label={`${p.name} price, last 90 days`}>
        <PriceAreaChart symbol={p.symbol} values={spark} />
      </div>
      </div>
      <dl className="mt-4 grid h-fit grid-cols-2 gap-x-4 gap-y-2.5 text-[12.5px]">
        <dt className="text-ink-3">Weight in portfolio</dt>
        <dd className="num text-right font-medium text-ink">{formatPct(p.weight, { dp: 2 })}</dd>
        <dt className="text-ink-3">Unrealised P&amp;L</dt>
        <dd className="text-right"><Delta value={p.pnl} pct={p.pnlPct} className="justify-end font-medium" /></dd>
        <dt className="text-ink-3">XIRR</dt>
        <dd className="num text-right font-medium text-ink">{p.xirr === null ? "—" : formatPct(p.xirr, { dp: 2 })}</dd>
        <dt className="text-ink-3">First bought</dt>
        <dd className="text-right font-medium text-ink">{formatDate(p.firstBuy)}</dd>
        <dt className="text-ink-3">{p.assetClass === "MUTUAL_FUND" ? "Purchases (incl. SIPs)" : "Buy lots"}</dt>
        <dd className="num text-right font-medium text-ink">{p.lots}</dd>
        <dt className="text-ink-3">{p.assetClass === "MUTUAL_FUND" ? "Category" : "Sector"}</dt>
        <dd className="text-right font-medium text-ink">{p.sector}</dd>
      </dl>
    </div>
  );
}

function InvestSkeleton() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-64 w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
