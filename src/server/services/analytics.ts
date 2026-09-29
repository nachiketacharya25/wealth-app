import "server-only";
import { addMonths, istDayKey, istMonthKey, monthStart } from "@/lib/dates";
import { detectRecurring, monthlyFlows, spendOf } from "@/server/finance/cashflow";
import { repo } from "@/server/repo/repository";

export function monthKeys(n: number, now = new Date()): string[] {
  const cur = monthStart(istDayKey(now));
  return Array.from({ length: n }, (_, i) => addMonths(cur, i - n + 1).slice(0, 7));
}

const SUBSCRIPTION_CATEGORIES = new Set(["entertainment", "bills", "healthcare", "education"]);

export function spendingAnalytics(userId: string, months = 12, now = new Date()) {
  const r = repo();
  const txns = r.listTransactions(userId);
  const cats = new Map(r.listCategories(userId).map((c) => [c.id, c]));
  const keys = monthKeys(months, now);
  const flows = monthlyFlows(txns, keys);
  const curKey = keys[keys.length - 1];
  const prev3 = keys.slice(-4, -1);
  const inWindow = new Set(keys);

  // Category breakdown
  const catMap = new Map<string, { total: number; thisMonth: number; prev3: number; byMonth: Record<string, number> }>();
  const merchMap = new Map<string, { total: number; count: number; categoryId: string }>();
  for (const t of txns) {
    const s = spendOf(t);
    if (!s) continue;
    const mk = istMonthKey(t.postedAt);
    if (!inWindow.has(mk)) continue;
    const c = catMap.get(t.categoryId) ?? { total: 0, thisMonth: 0, prev3: 0, byMonth: {} };
    c.total += s;
    c.byMonth[mk] = (c.byMonth[mk] ?? 0) + s;
    if (mk === curKey) c.thisMonth += s;
    if (prev3.includes(mk)) c.prev3 += s;
    catMap.set(t.categoryId, c);
    const m = merchMap.get(t.merchant) ?? { total: 0, count: 0, categoryId: t.categoryId };
    m.total += s;
    m.count++;
    merchMap.set(t.merchant, m);
  }
  const totalSpend = [...catMap.values()].reduce((s, c) => s + c.total, 0);
  const categories = [...catMap.entries()]
    .map(([id, c]) => ({
      id,
      name: cats.get(id)?.name ?? id,
      total: c.total,
      share: totalSpend ? c.total / totalSpend : 0,
      thisMonth: c.thisMonth,
      avg3m: Math.round(c.prev3 / 3),
      monthlyAvg: Math.round(c.total / months),
      byMonth: keys.map((k) => c.byMonth[k] ?? 0),
    }))
    .sort((a, b) => b.total - a.total);

  const merchants = [...merchMap.entries()]
    .map(([merchant, m]) => ({ merchant, ...m, categoryName: cats.get(m.categoryId)?.name ?? m.categoryId }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 12);

  const since = addMonths(monthStart(istDayKey(now)), -13);
  const recurring = detectRecurring(txns.filter((t) => istDayKey(t.postedAt) >= since)).map((s) => ({
    ...s,
    categoryName: cats.get(s.categoryId)?.name ?? s.categoryId,
  }));
  const subscriptions = recurring.filter((s) => s.type === "EXPENSE" && SUBSCRIPTION_CATEGORIES.has(s.categoryId));
  const commitments = recurring.filter((s) => !subscriptions.includes(s));

  const full = flows.slice(0, -1); // exclude the in-progress month from averages
  const avg = (f: (x: (typeof flows)[number]) => number) => (full.length ? Math.round(full.reduce((s, x) => s + f(x), 0) / full.length) : 0);
  const avgIncome = avg((x) => x.income);
  const avgNet = avg((x) => x.net);

  return {
    months: keys,
    flows,
    categories,
    merchants,
    subscriptions,
    commitments,
    summary: {
      avgIncome,
      avgSpend: avg((x) => x.spend),
      avgEmi: avg((x) => x.emi),
      avgInvested: avg((x) => x.invested),
      avgNet,
      savingsRate: avgIncome ? avgNet / avgIncome : 0,
      subscriptionsMonthly: subscriptions.reduce((s, x) => s + x.monthlyEquivalent, 0),
      thisMonthSpend: flows[flows.length - 1].spend,
      lastMonthSpend: flows[flows.length - 2]?.spend ?? 0,
    },
  };
}
