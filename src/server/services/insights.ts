import "server-only";
/**
 * Insights are factual observations about the user's own data — never recommendations.
 * Every insight cites the records/calculation it was derived from.
 */
import { addDays, istDayKey, monthStart } from "@/lib/dates";
import { formatDateShort, formatINR, formatPct } from "@/lib/format";
import { detectRecurring, spendOf } from "@/server/finance/cashflow";
import { repo } from "@/server/repo/repository";
import { netWorthHistory } from "./networth";

export interface Insight {
  id: string;
  kind: "anomaly" | "status" | "milestone" | "info";
  tone: "attention" | "neutral" | "positive";
  title: string;
  detail: string;
  basis: string;
  href?: string;
}

export function insights(userId: string, now = new Date()): Insight[] {
  const r = repo();
  const out: Insight[] = [];
  const today = istDayKey(now);
  const dom = Number(today.slice(8, 10));
  const txns = r.listTransactions(userId);
  const cats = new Map(r.listCategories(userId).map((c) => [c.id, c.name]));

  // 1. Category pace vs the same point of the previous three months
  const cur = new Map<string, number>();
  const prior = new Map<string, number>();
  const curStart = monthStart(today);
  const windows = [1, 2, 3].map((k) => {
    const s = monthStart(addDays(curStart, -1 - 31 * (k - 1)));
    return { start: s, end: addDays(s, dom - 1) };
  });
  for (const t of txns) {
    const s = spendOf(t);
    // Pace is about discretionary spend: skip fixed commitments and recognized recurring charges.
    if (!s || t.recurringKey || t.categoryId === "rent" || t.categoryId === "cat_family") continue;
    const d = istDayKey(t.postedAt);
    if (d >= curStart && d <= today) cur.set(t.categoryId, (cur.get(t.categoryId) ?? 0) + s);
    for (const w of windows) if (d >= w.start && d <= w.end) prior.set(t.categoryId, (prior.get(t.categoryId) ?? 0) + s / 3);
  }
  const pace = [...cur.entries()]
    .map(([id, v]) => ({ id, v, base: prior.get(id) ?? 0 }))
    .filter((x) => x.base >= 200000 && x.v / x.base >= 1.35 && x.v - x.base >= 300000)
    .sort((a, b) => b.v - b.base - (a.v - a.base));
  for (const p of pace.slice(0, 2)) {
    out.push({
      id: `pace-${p.id}`,
      kind: "anomaly",
      tone: "attention",
      title: `${cats.get(p.id)} spending is ${formatPct(p.v / p.base - 1, { dp: 0 })} above usual`,
      detail: `${formatINR(p.v)} so far this month vs ${formatINR(Math.round(p.base))} on average by day ${dom} of the last three months.`,
      basis: `Sum of posted ${cats.get(p.id)} debits net of refunds, month-to-date vs 3-month same-period average.`,
      href: `/transactions?category=${p.id}&from=${curStart}`,
    });
  }

  // 2. Unusually large recent expense (vs the category's 90th percentile over a year)
  const yearAgo = addDays(today, -365);
  const byCat = new Map<string, number[]>();
  for (const t of txns) if (spendOf(t) > 0 && istDayKey(t.postedAt) >= yearAgo) byCat.set(t.categoryId, [...(byCat.get(t.categoryId) ?? []), t.amount]);
  const recentBig = txns
    .filter((t) => spendOf(t) > 0 && istDayKey(t.postedAt) >= addDays(today, -14) && t.amount >= 1000000 && t.type === "EXPENSE")
    .filter((t) => {
      const arr = [...(byCat.get(t.categoryId) ?? [])].sort((a, b) => a - b);
      return arr.length > 10 && t.amount > 2.5 * arr[Math.floor(arr.length * 0.9)];
    })
    .slice(0, 1);
  for (const t of recentBig) {
    out.push({
      id: `large-${t.id}`,
      kind: "anomaly",
      tone: "attention",
      title: `Large ${cats.get(t.categoryId)?.toLowerCase()} payment: ${formatINR(t.amount)}`,
      detail: `${t.merchant} on ${formatDateShort(t.postedAt)} — more than 2.5× your typical large ${cats.get(t.categoryId)?.toLowerCase()} expense.`,
      basis: "Compared with the 90th percentile of this category's expenses over the last 12 months.",
      href: `/transactions?q=${encodeURIComponent(t.merchant)}`,
    });
  }

  // 3. Data freshness / consent status
  for (const a of r.listAccounts(userId)) {
    if (a.status === "ERROR" || a.status === "DISCONNECTED") {
      const consent = r.listConsents(userId).find((c) => c.id === a.consentId);
      out.push({
        id: `stale-${a.id}`,
        kind: "status",
        tone: "attention",
        title: `${a.name} is not syncing`,
        detail: `Last synchronized ${formatDateShort(a.lastSyncedAt)}. ${consent?.status === "EXPIRED" ? "The data-sharing consent has expired." : "The connection needs attention."} Figures for this account may be out of date.`,
        basis: `Account status ${a.status}; consent ${consent?.status ?? "unknown"}.`,
        href: "/accounts",
      });
    }
  }

  // 4. Card utilization (factual)
  for (const a of r.listAccounts(userId)) {
    if (a.group !== "CREDIT_CARD" || !a.creditLimit) continue;
    const u = a.balance / a.creditLimit;
    if (u >= 0.3) {
      out.push({
        id: `util-${a.id}`,
        kind: "info",
        tone: "neutral",
        title: `${a.name} is at ${formatPct(u, { dp: 0 })} of its limit`,
        detail: `${formatINR(a.balance)} outstanding on a ${formatINR(a.creditLimit)} limit.`,
        basis: "Current outstanding ÷ credit limit, from the latest card sync.",
        href: "/liabilities",
      });
    }
  }

  // 5. New recurring charges detected in the last 60 days
  const recent = detectRecurring(txns.filter((t) => istDayKey(t.postedAt) >= addDays(today, -400)));
  for (const s of recent) {
    const first = txns.filter((t) => t.merchant === s.merchant && t.status === "POSTED").at(-1);
    if (first && istDayKey(first.postedAt) >= addDays(today, -60)) {
      out.push({
        id: `new-rec-${s.key}`,
        kind: "info",
        tone: "neutral",
        title: `New recurring charge: ${s.merchant}`,
        detail: `${formatINR(s.averageAmount)} ${s.cadence.toLowerCase()} since ${formatDateShort(first.postedAt)}.`,
        basis: "Detected from regular charge intervals and stable amounts.",
        href: "/analytics",
      });
    }
  }

  // 6. Recent milestone
  const hist = netWorthHistory(userId, "1Y", now);
  const m = hist.milestones.at(-1);
  if (m && m.t.slice(0, 10) >= addDays(today, -120)) {
    out.push({
      id: `milestone-${m.t}`,
      kind: "milestone",
      tone: "positive",
      title: `Net worth ${m.label.toLowerCase()}`,
      detail: `First reached on ${formatDateShort(m.t)}.`,
      basis: "Daily end-of-day net-worth snapshots.",
    });
  }

  return out.slice(0, 6);
}
