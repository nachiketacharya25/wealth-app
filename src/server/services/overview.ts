import "server-only";
import { marketData } from "@/server/providers/registry";
import { repo } from "@/server/repo/repository";
import { spendingAnalytics } from "./analytics";
import { insights } from "./insights";
import { liabilitiesOverview } from "./liabilities";
import { allocation, currentSnapshot, hasAnyData, todayChange } from "./networth";
import { portfolioSummary } from "./portfolio";
import { lookups, toView } from "./views";

export function overview(userId: string, now = new Date()) {
  if (!hasAnyData(userId)) return { empty: true as const };
  const snap = currentSnapshot(userId, now);
  const change = todayChange(userId, now);
  const { positions, totals } = portfolioSummary(userId, now);
  const liab = liabilitiesOverview(userId, now);
  const analytics = spendingAnalytics(userId, 6, now);
  const l = lookups(userId);
  const r = repo();

  const liabilityBreakdown = [
    ...liab.loans.map((x) => ({ id: x.id, label: `${x.institution} ${x.typeLabel.toLowerCase()}`, value: x.outstanding, monthly: x.monthly, kind: x.type })),
    ...liab.cards.map((c) => ({ id: c.id, label: c.name, value: c.outstanding, monthly: 0, kind: "CREDIT_CARD" })),
  ].sort((a, b) => b.value - a.value);

  const movers = [...positions].sort((a, b) => Math.abs(b.dayChange) - Math.abs(a.dayChange)).slice(0, 4);

  return {
    empty: false as const,
    netWorth: snap.netWorth,
    assets: snap.assets,
    liabilities: snap.liabilities,
    change,
    allocation: allocation(snap.byCategory),
    liabilityBreakdown,
    liabilityTotals: liab.totals,
    portfolio: { ...totals, movers: movers.map((p) => ({ symbol: p.symbol, name: p.name, dayChange: p.dayChange, dayChangePct: p.dayChangePct, value: p.value })) },
    cashflow: analytics.flows,
    savingsRate: analytics.summary.savingsRate,
    recent: r.listTransactions(userId).slice(0, 8).map((t) => toView(t, l)),
    insights: insights(userId, now),
    market: marketData().getMarketStatus(now),
    freshness: r.listAccounts(userId).map((a) => ({ id: a.id, name: a.name, status: a.status, lastSyncedAt: a.lastSyncedAt })),
  };
}
