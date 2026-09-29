import "server-only";
import { addDays, istDayKey, yearFraction } from "@/lib/dates";
import { concentration, groupWeights } from "@/server/finance/portfolio";
import { cagr, xirr } from "@/server/finance/returns";
import { marketData } from "@/server/providers/registry";
import { repo } from "@/server/repo/repository";
import { holdingQtyOn, livePositions } from "./valuation";

const CLASS_LABEL = { EQUITY: "Stocks", ETF: "ETFs", MUTUAL_FUND: "Mutual funds" } as const;

export function portfolioSummary(userId: string, now = new Date()) {
  const positions = livePositions(userId, now);
  const invested = positions.reduce((s, p) => s + p.invested, 0);
  const value = positions.reduce((s, p) => s + p.value, 0);
  const dayChange = positions.reduce((s, p) => s + p.dayChange, 0);
  const today = istDayKey(now);

  const flows = repo()
    .listHoldings(userId)
    .flatMap((h) => h.lots.map((l) => ({ date: l.date, amount: -l.quantity * l.price })));
  flows.push({ date: today, amount: value });
  const weightedYears = invested
    ? positions.reduce((s, p) => s + p.invested * yearFraction(p.firstBuy, today), 0) / invested
    : 0;

  return {
    positions,
    totals: {
      invested,
      value,
      pnl: value - invested,
      pnlPct: invested ? (value - invested) / invested : 0,
      dayChange,
      dayChangePct: value - dayChange ? dayChange / (value - dayChange) : 0,
      xirr: xirr(flows),
      cagr: cagr(invested, value, weightedYears),
      holdingYears: weightedYears,
    },
  };
}

export function portfolioDetail(userId: string, now = new Date()) {
  const { positions, totals } = portfolioSummary(userId, now);
  const md = marketData();
  const today = istDayKey(now);
  const byClass = groupWeights(positions, (p) => CLASS_LABEL[p.assetClass]);
  const bySector = groupWeights(
    positions.filter((p) => p.assetClass !== "MUTUAL_FUND"),
    (p) => p.sector,
  );
  const byFundCategory = groupWeights(
    positions.filter((p) => p.assetClass === "MUTUAL_FUND"),
    (p) => p.sector,
  );
  const conc = concentration(positions.map((p) => p.weight));

  // 1-year value vs invested series (weekly), plus 90-day sparkline per holding
  const holdings = repo().listHoldings(userId);
  const series: { t: string; value: number; invested: number }[] = [];
  for (let d = addDays(today, -364); d <= today; d = addDays(d, 7)) {
    let value = 0;
    let invested = 0;
    for (const h of holdings) {
      const q = holdingQtyOn(h, d);
      if (!q) continue;
      value += q * md.getCloseOn(h.symbol, d);
      for (const l of h.lots) if (l.date <= d) invested += l.quantity * l.price;
    }
    series.push({ t: `${d}T12:30:00.000Z`, value: Math.round(value), invested: Math.round(invested) });
  }
  series.push({ t: now.toISOString(), value: totals.value, invested: totals.invested });

  const sparks = Object.fromEntries(
    positions.map((p) => {
      const hist = md.getHistoricalPrices(p.symbol, addDays(today, -90), today).map((x) => x.close);
      hist.push(p.price);
      return [p.symbol, hist];
    }),
  );

  const sorted = [...positions].sort((a, b) => b.dayChangePct - a.dayChangePct);
  return {
    positions,
    totals,
    byClass,
    bySector,
    byFundCategory,
    concentration: conc,
    largest: positions.slice(0, 5).map((p) => ({ symbol: p.symbol, name: p.name, weight: p.weight, value: p.value })),
    movers: { gainers: sorted.slice(0, 3), losers: sorted.slice(-3).reverse() },
    series,
    sparks,
    market: md.getMarketStatus(now),
  };
}
