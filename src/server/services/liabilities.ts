import "server-only";
import { addMonths, istDayKey } from "@/lib/dates";
import { repo } from "@/server/repo/repository";
import { liabilityEmi, liabilityOutstandingOn, loanSchedule, snapshotAt } from "./valuation";

const TYPE_LABEL: Record<string, string> = {
  HOME_LOAN: "Home loan",
  PERSONAL_LOAN: "Personal loan",
  EDUCATION_LOAN: "Education loan",
  VEHICLE_LOAN: "Vehicle loan",
  BNPL: "Pay later",
  OTHER: "Other debt",
  CREDIT_CARD: "Credit card",
};

export function liabilitiesOverview(userId: string, now = new Date()) {
  const r = repo();
  const today = istDayKey(now);
  const sources = new Map(r.dataSources().map((d) => [d.id, d.name]));

  const loans = r.listLiabilities(userId).map((l) => {
    const amortizing = l.fixedOutstanding === undefined;
    const schedule = amortizing ? loanSchedule(l) : [];
    const outstanding = liabilityOutstandingOn(l, today);
    const next = schedule.find((row) => row.date > today);
    const remaining = schedule.filter((row) => row.date > today);
    const interestRemaining = remaining.reduce((s, row) => s + row.interest, 0);
    return {
      id: l.id,
      kind: "LOAN" as const,
      name: l.name,
      type: l.type,
      typeLabel: TYPE_LABEL[l.type],
      institution: l.institution,
      source: l.source,
      sourceName: sources.get(l.dataSourceId) ?? "",
      principal: l.principal,
      outstanding,
      repaidPct: l.principal ? 1 - outstanding / l.principal : 0,
      rate: l.interestRateBps / 10_000,
      monthly: amortizing ? liabilityEmi(l) : 0,
      remainingMonths: remaining.length,
      interestRemaining,
      nextPayment: next ? { date: next.date, amount: next.emi, principal: next.principal, interest: next.interest } : amortizing ? null : { date: addMonths(today, 1).slice(0, 8) + "01", amount: outstanding, principal: outstanding, interest: 0 },
      payoffDate: schedule.at(-1)?.date ?? null,
      lastUpdatedAt: l.lastUpdatedAt,
    };
  });

  const cards = r
    .listAccounts(userId)
    .filter((a) => a.group === "CREDIT_CARD")
    .map((a) => {
      const due = today.slice(8, 10) < "05" ? today.slice(0, 8) + "05" : addMonths(today.slice(0, 8) + "05", 1);
      return {
        id: a.id,
        kind: "CARD" as const,
        name: a.name,
        type: "CREDIT_CARD",
        typeLabel: "Credit card",
        institution: a.institution,
        maskedNumber: a.maskedNumber,
        sourceName: sources.get(a.dataSourceId) ?? "",
        outstanding: a.balance,
        limit: a.creditLimit ?? 0,
        utilization: a.creditLimit ? a.balance / a.creditLimit : 0,
        nextPayment: { date: due, amount: a.balance, minimumDue: Math.round(a.balance * 0.05) },
        lastUpdatedAt: a.lastSyncedAt,
        status: a.status,
      };
    });

  const totalDebt = loans.reduce((s, l) => s + l.outstanding, 0) + cards.reduce((s, c) => s + c.outstanding, 0);
  const monthly = loans.reduce((s, l) => s + l.monthly, 0);
  const assets = snapshotAt(userId, now).assets;
  const weightedRate = loans.reduce((s, l) => s + l.rate * l.outstanding, 0) / (loans.reduce((s, l) => s + l.outstanding, 0) || 1);

  // Debt timeline: projected outstanding per amortizing loan, every 6 months until payoff
  // Smallest balances at the bottom of the stack so the largest loan's line stays on top.
  const amortizing = r
    .listLiabilities(userId)
    .filter((l) => l.fixedOutstanding === undefined && liabilityOutstandingOn(l, today) > 0)
    .sort((a, b) => liabilityOutstandingOn(a, today) - liabilityOutstandingOn(b, today));
  const lastPayoff = amortizing.map((l) => loanSchedule(l).at(-1)?.date ?? today).sort().at(-1) ?? today;
  const timeline: { t: string; values: Record<string, number> }[] = [];
  for (let d = today; ; d = addMonths(d, 6)) {
    const values = Object.fromEntries(amortizing.map((l) => [l.id, liabilityOutstandingOn(l, d)]));
    timeline.push({ t: d, values });
    if (d > lastPayoff) break;
  }

  return {
    loans,
    cards,
    totals: {
      debt: totalDebt,
      monthly,
      debtToAsset: assets ? totalDebt / assets : 0,
      weightedRate,
      interestRemaining: loans.reduce((s, l) => s + l.interestRemaining, 0),
    },
    timeline: { series: amortizing.map((l) => ({ id: l.id, label: `${l.institution} ${l.name.toLowerCase()}` })), points: timeline },
  };
}
