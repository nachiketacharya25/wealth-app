"use client";
import { Repeat } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Flow } from "@/components/charts/CashFlowChart";
import { CashFlowChart, NetCashFlowChart, preloadCharts } from "@/components/charts/lazy";
import { Legend } from "@/components/charts/Legend";
import { Sparkline } from "@/components/charts/Sparkline";
import { Card, CardHeader, ErrorState, Metric, Notice, PageHeader, Segmented, Skeleton } from "@/components/ui/primitives";
import { ScrollReveal } from "@/components/ui/ScrollReveal";
import { useApi } from "@/lib/api";
import { formatDateShort, formatINR, formatINRCompact, formatMonth, formatPct } from "@/lib/format";
import { CHART, SERIES } from "@/lib/palette";

interface Recurring {
  key: string;
  merchant: string;
  categoryName: string;
  cadence: "MONTHLY" | "YEARLY";
  averageAmount: number;
  lastDate: string;
  monthlyEquivalent: number;
  occurrences: number;
  type: string;
}
interface Analytics {
  months: string[];
  flows: Flow[];
  categories: { id: string; name: string; total: number; share: number; thisMonth: number; avg3m: number; monthlyAvg: number; byMonth: number[] }[];
  merchants: { merchant: string; total: number; count: number; categoryName: string }[];
  subscriptions: Recurring[];
  commitments: Recurring[];
  summary: { avgIncome: number; avgSpend: number; avgEmi: number; avgInvested: number; avgNet: number; savingsRate: number; subscriptionsMonthly: number; thisMonthSpend: number; lastMonthSpend: number };
}

export function AnalyticsView() {
  const [months, setMonths] = useState<"6" | "12" | "24">("12");
  const { data, error, mutate } = useApi<Analytics>(`/api/v1/analytics?months=${months}`);
  useEffect(() => preloadCharts("cashFlow", "netCashFlow"), []);

  const header = (
    <PageHeader
      title="Analytics"
      subtitle="Where your money goes — and what's left over."
      actions={<Segmented label="Period" value={months} onChange={setMonths} options={[{ value: "6", label: "6M" }, { value: "12", label: "12M" }, { value: "24", label: "24M" }]} />}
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
        <Skeleton className="h-[700px] w-full" />
      </div>
    );

  const s = data.summary;
  const maxCat = Math.max(...data.categories.map((c) => c.total), 1);
  const maxMerchant = Math.max(...data.merchants.map((m) => m.total), 1);
  const netData = data.flows.map((f) => ({ label: formatMonth(f.month), net: f.net, month: f.month }));

  return (
    <ScrollReveal>
      {header}

      <Card className="mb-5 grid grid-cols-2 gap-6 p-5 md:grid-cols-3 xl:grid-cols-6">
        <Metric label="Avg. monthly income" value={<span className="num">{formatINRCompact(s.avgIncome)}</span>} />
        <Metric label="Avg. monthly spend" value={<span className="num">{formatINRCompact(s.avgSpend)}</span>} hint="Excludes EMIs & investments" />
        <Metric label="Avg. EMIs" value={<span className="num">{formatINRCompact(s.avgEmi)}</span>} />
        <Metric size="lg" label="Savings rate" value={<span className="num">{formatPct(s.savingsRate, { dp: 1 })}</span>} hint="(Income − spend − EMIs) ÷ income" />
        <Metric label="Subscriptions" value={<span className="num">{formatINR(s.subscriptionsMonthly)}</span>} hint="per month, detected" />
        <Metric
          label="Spend this month"
          value={<span className="num">{formatINRCompact(s.thisMonthSpend)}</span>}
          hint={<>vs {formatINRCompact(s.lastMonthSpend)} last month</>}
        />
      </Card>

      <div className="mb-5 grid grid-cols-12 gap-5">
        <Card className="col-span-12 xl:col-span-8">
          <CardHeader title="Income vs expenses" subtitle="Monthly, including EMIs" action={<Legend items={[{ label: "Income", color: CHART.income }, { label: "Spending + EMIs", color: CHART.spend }]} />} />
          <div className="px-3 pb-4 pt-3">
            <CashFlowChart flows={data.flows} height={260} />
          </div>
        </Card>
        <Card className="col-span-12 xl:col-span-4">
          <CardHeader title="Net cash flow" subtitle="Income − spending − EMIs" />
          <div className="h-[260px] px-3 pb-4 pt-3">
            <NetCashFlowChart data={netData} />
          </div>
        </Card>
      </div>

      <div className="mb-5 grid grid-cols-12 gap-5">
        <Card className="col-span-12 xl:col-span-7">
          <CardHeader title="Where does my money go?" subtitle={`Spending by category, last ${months} months`} />
          <div className="overflow-x-auto px-5 pb-5 pt-3">
            <table className="w-full min-w-[560px] text-[13px]">
              <thead className="uppercase text-ink-3">
                <tr>
                  <th scope="col" className="pb-2 text-left">Category</th>
                  <th scope="col" className="w-[34%] pb-2 text-left"><span className="sr-only">Share</span></th>
                  <th scope="col" className="pb-2 text-right">Total</th>
                  <th scope="col" className="pb-2 text-right">This month</th>
                  <th scope="col" className="pb-2 text-right">3-mo avg</th>
                  <th scope="col" className="pb-2 text-right">Trend</th>
                </tr>
              </thead>
              <tbody>
                {data.categories.map((c) => (
                  <tr key={c.id} className="group border-t border-line">
                    <td className="py-2.5 pr-3">
                      <Link href={`/transactions?category=${c.id}`} className="font-medium text-ink hover:underline">{c.name}</Link>
                    </td>
                    <td className="pr-4">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 rounded-full bg-surface-3">
                          <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${(c.total / maxCat) * 100}%`, background: SERIES[0] }} />
                        </div>
                        <span className="num w-10 text-right text-[11px] text-ink-3">{formatPct(c.share, { dp: 0 })}</span>
                      </div>
                    </td>
                    <td className="num text-right font-semibold text-ink">{formatINRCompact(c.total)}</td>
                    <td className="num text-right text-ink-2">{formatINRCompact(c.thisMonth)}</td>
                    <td className="num text-right text-ink-2">{formatINRCompact(c.avg3m)}</td>
                    <td className="pl-3 text-right">
                      <Sparkline values={c.byMonth} width={72} height={22} color={SERIES[0]} className="ml-auto" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card className="col-span-12 xl:col-span-5">
          <CardHeader title="Top merchants" subtitle={`Last ${months} months`} />
          <ul className="px-5 pb-5 pt-3">
            {data.merchants.map((m) => (
              <li key={m.merchant} className="border-t border-line py-2.5 first:border-0">
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <Link href={`/transactions?q=${encodeURIComponent(m.merchant)}`} className="truncate font-medium text-ink hover:underline">{m.merchant}</Link>
                  <span className="num shrink-0 font-semibold text-ink">{formatINRCompact(m.total)}</span>
                </div>
                <div className="mt-1 flex items-center gap-3">
                  <div className="h-1 flex-1 rounded-full bg-surface-3">
                    <div className="h-full rounded-full" style={{ width: `${(m.total / maxMerchant) * 100}%`, background: SERIES[0] }} />
                  </div>
                  <span className="shrink-0 text-[11px] text-ink-3">{m.count} txns · {m.categoryName}</span>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid grid-cols-12 gap-5">
        <RecurringCard title="Subscriptions" subtitle="Detected from regular, stable charges" items={data.subscriptions} className="col-span-12 lg:col-span-6" />
        <RecurringCard title="Recurring commitments" subtitle="EMIs, SIPs, rent and transfers" items={data.commitments} className="col-span-12 lg:col-span-6" />
      </div>

      <Notice className="mt-6">
        Spending = posted expenses minus refunds. Transfers between your own accounts, investments and card bill payments are excluded so nothing is counted twice. EMIs are shown separately. Categories can be changed on any transaction.
      </Notice>
    </ScrollReveal>
  );
}

function RecurringCard({ title, subtitle, items, className }: { title: string; subtitle: string; items: Recurring[]; className?: string }) {
  const total = items.reduce((s, i) => s + i.monthlyEquivalent, 0);
  return (
    <Card className={className}>
      <CardHeader title={title} subtitle={subtitle} action={<span className="type-value">{formatINR(total)}<span className="ml-0.5 text-xs font-normal text-ink-3">/mo</span></span>} />
      <ul className="px-5 pb-4 pt-2">
        {items.length === 0 && <li className="py-4 text-sm text-ink-3">None detected yet.</li>}
        {items.map((i) => (
          <li key={i.key} className="flex items-center gap-3 border-t border-line py-2.5 text-[13px] first:border-0">
            <Repeat className="size-3.5 shrink-0 text-ink-3" aria-hidden />
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium text-ink">{i.merchant}</div>
              <div className="mt-0.5 text-[11.5px] text-ink-3">
                {i.categoryName} · {i.cadence === "MONTHLY" ? "Monthly" : "Yearly"} · last {formatDateShort(i.lastDate)}
              </div>
            </div>
            <div className="text-right">
              <div className="num font-semibold text-ink">{formatINR(i.averageAmount)}</div>
              {i.cadence === "YEARLY" && <div className="num text-[11px] text-ink-3">≈ {formatINR(i.monthlyEquivalent)}/mo</div>}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

