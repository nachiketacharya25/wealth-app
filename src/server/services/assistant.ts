import "server-only";
/**
 * Data-grounded assistant.
 *
 * Deterministic intent routing over the user's own records: every number in an answer is
 * computed here and cited; nothing is generated. Requests for personalized investment
 * advice are declined unless the ADVISORY gate is open (it cannot be without a SEBI IA
 * registration — see compliance/gates.ts).
 *
 * An LLM can later be placed in front of this as a *phrasing* layer, with these tools as
 * its only data access, keeping the same citation and refusal guarantees.
 */
import { istDayKey, monthStart } from "@/lib/dates";
import { formatDateShort, formatINR, formatPct } from "@/lib/format";
import { isGateOpen } from "@/server/compliance/gates";
import { incomeOf, spendOf } from "@/server/finance/cashflow";
import { repo } from "@/server/repo/repository";
import { allocation, currentSnapshot, todayChange } from "./networth";
import { parseQuery } from "./nl-query";
import { portfolioSummary } from "./portfolio";
import { knownMerchants } from "./transactions";
import { dailySnapshots } from "./valuation";
import { liabilitiesOverview } from "./liabilities";

export interface AssistantAnswer {
  kind: "calculation" | "refusal" | "unknown";
  answer: string;
  figures: { label: string; value: string }[];
  citations: { label: string; detail: string; href?: string }[];
  assumptions: string[];
  label: "FACTUAL" | "EDUCATIONAL" | "OUT_OF_SCOPE";
}

const ADVICE = /\b(should i|recommend|suggest|best (fund|stock|mutual fund|investment)|which (stock|fund|mutual fund) (to|should)|what to buy|buy or sell|good time to|advise|advice|tips?|target price|will .* go up|predict)\b/i;

export function ask(userId: string, question: string, now = new Date()): AssistantAnswer {
  const q = question.trim();
  const lower = q.toLowerCase();
  const staleNote = staleAccounts(userId);

  if (ADVICE.test(lower) && !isGateOpen("ADVISORY")) {
    return {
      kind: "refusal",
      label: "OUT_OF_SCOPE",
      answer:
        "I can't give personalized investment advice or recommendations. Meridian is a tracking and analytics tool and is not a SEBI-registered Investment Adviser. I can show you facts about your own portfolio, like allocation, returns and concentration, so you can decide for yourself or discuss them with a registered adviser.",
      figures: [],
      citations: [{ label: "Regulatory status", detail: "See Legal & disclosures", href: "/legal" }],
      assumptions: [],
    };
  }

  if (/\ballocation|allocated|where is my money\b/.test(lower)) {
    const snap = currentSnapshot(userId, now);
    const alloc = allocation(snap.byCategory).filter((a) => a.value > 0).sort((a, b) => b.value - a.value);
    return {
      kind: "calculation",
      label: "FACTUAL",
      answer: `Your assets total ${formatINR(snap.assets)}. The largest share is ${alloc[0].label.toLowerCase()} at ${formatPct(alloc[0].weight, { dp: 1 })}.`,
      figures: alloc.map((a) => ({ label: a.label, value: `${formatINR(a.value)} · ${formatPct(a.weight, { dp: 1 })}` })),
      citations: [{ label: "Assets", detail: "Current value of all connected and manual assets", href: "/assets" }],
      assumptions: ["Manual assets are valued at their most recent entry.", ...staleNote],
    };
  }

  if (/\b(contribut|gain|gains|best perform|top perform|winners?|losers?|worst)\b/.test(lower) && /\b(invest|holding|stock|fund|portfolio|gain|perform)/.test(lower)) {
    const { positions, totals } = portfolioSummary(userId, now);
    const byPnl = [...positions].sort((a, b) => b.pnl - a.pnl);
    const worst = /\b(losers?|worst)\b/.test(lower);
    const list = worst ? byPnl.slice(-5).reverse() : byPnl.slice(0, 5);
    return {
      kind: "calculation",
      label: "FACTUAL",
      answer: worst
        ? `Your weakest holdings by absolute P&L are listed below. Overall unrealised P&L is ${formatINR(totals.pnl, { sign: true })}.`
        : `${list[0].name} contributed the most: ${formatINR(list[0].pnl, { sign: true })} of your ${formatINR(totals.pnl, { sign: true })} total unrealised gain.`,
      figures: list.map((p) => ({ label: p.name, value: `${formatINR(p.pnl, { sign: true })} (${formatPct(p.pnlPct, { sign: true, dp: 1 })})` })),
      citations: [{ label: "Holdings", detail: `${positions.length} positions valued at simulated prices`, href: "/investments" }],
      assumptions: ["Unrealised P&L = current value − cost (weighted average buy price).", "Prices are DEMO data, not live quotes."],
    };
  }

  if (/\bnet ?worth\b/.test(lower)) {
    const snap = currentSnapshot(userId, now);
    const daily = dailySnapshots(userId, now);
    const today = istDayKey(now);
    let from = daily[0];
    let period = "since tracking began";
    if (/\b(this|current) year|ytd\b/.test(lower)) {
      from = daily.find((p) => p.day >= `${today.slice(0, 4)}-01-01`) ?? from;
      period = `since 1 Jan ${today.slice(0, 4)}`;
    } else if (/\b(this|current) month\b/.test(lower)) {
      from = daily.find((p) => p.day >= monthStart(today)) ?? from;
      period = "this month";
    } else if (/\blast year|past year|12 months\b/.test(lower)) {
      from = daily[Math.max(0, daily.length - 365)];
      period = "over the last 12 months";
    } else if (/\btoday\b/.test(lower)) {
      const c = todayChange(userId, now);
      return {
        kind: "calculation", label: "FACTUAL",
        answer: `Your net worth is ${formatINR(snap.netWorth)}, ${formatINR(c.abs, { sign: true })} (${formatPct(c.pct, { sign: true })}) since yesterday's close.`,
        figures: [{ label: "Net worth", value: formatINR(snap.netWorth) }],
        citations: [{ label: "Net worth", detail: "Assets − liabilities, valued now", href: "/" }],
        assumptions: ["Intraday change is driven by simulated market prices.", ...staleNote],
      };
    }
    const change = snap.netWorth - from.netWorth;
    const isChange = /\b(change|grow|grew|increase|decrease|up|down)\b/.test(lower) || period !== "since tracking began";
    return {
      kind: "calculation",
      label: "FACTUAL",
      answer: isChange
        ? `Your net worth changed by ${formatINR(change, { sign: true })} (${formatPct(from.netWorth ? change / from.netWorth : 0, { sign: true })}) ${period}, from ${formatINR(from.netWorth)} to ${formatINR(snap.netWorth)}.`
        : `Your net worth is ${formatINR(snap.netWorth)}: ${formatINR(snap.assets)} in assets less ${formatINR(snap.liabilities)} in liabilities.`,
      figures: [
        { label: "Assets", value: formatINR(snap.assets) },
        { label: "Liabilities", value: formatINR(snap.liabilities) },
        { label: `Start (${formatDateShort(from.day)})`, value: formatINR(from.netWorth) },
      ],
      citations: [{ label: "Net-worth history", detail: "Daily end-of-day snapshots", href: "/" }],
      assumptions: [...staleNote],
    };
  }

  if (/\b(debt|liabilit|owe|loans?|emi)\b/.test(lower)) {
    const l = liabilitiesOverview(userId, now);
    return {
      kind: "calculation",
      label: "FACTUAL",
      answer: `You owe ${formatINR(l.totals.debt)} in total, with ${formatINR(l.totals.monthly)} in monthly EMIs. Your debt-to-asset ratio is ${formatPct(l.totals.debtToAsset, { dp: 1 })}.`,
      figures: [...l.loans.map((x) => ({ label: `${x.institution} ${x.typeLabel.toLowerCase()}`, value: formatINR(x.outstanding) })), ...l.cards.map((c) => ({ label: c.name, value: formatINR(c.outstanding) }))],
      citations: [{ label: "Liabilities", detail: "Loan schedules and card outstanding", href: "/liabilities" }],
      assumptions: ["Loan balances follow the standard reducing-balance amortization schedule."],
    };
  }

  // Transaction questions: spending, income, largest expenses
  const parsed = parseQuery(q, knownMerchants(userId), now);
  const f = parsed.filter;
  const today = istDayKey(now);
  const from = f.from ?? monthStart(today);
  const to = f.to ?? today;
  const periodLabel = parsed.understood.find((u) => /month|week|today|yesterday|year|last|\d{4}/i.test(u)) ?? "This month";
  const txns = repo()
    .listTransactions(userId)
    .filter((t) => {
      const d = istDayKey(t.postedAt);
      if (d < from || d > to) return false;
      if (f.merchant && t.merchant.toLowerCase() !== f.merchant) return false;
      if (f.categories?.length && !f.categories.includes(t.categoryId)) return false;
      if (f.methods?.length && !f.methods.includes(t.method)) return false;
      if (f.min !== undefined && t.amount < f.min) return false;
      if (f.max !== undefined && t.amount > f.max) return false;
      return true;
    });
  const href = `/transactions?q=${encodeURIComponent(q)}`;

  if (/\b(largest|biggest|top|highest)\b/.test(lower) && /\b(expense|spend|purchase|payment|transaction)/.test(lower)) {
    const top = txns.filter((t) => spendOf(t) > 0).sort((a, b) => b.amount - a.amount).slice(0, 5);
    if (!top.length) return nothingFound(periodLabel, staleNote);
    return {
      kind: "calculation",
      label: "FACTUAL",
      answer: `Your largest expense ${periodLabel.toLowerCase()} was ${formatINR(top[0].amount)} at ${top[0].merchant} on ${formatDateShort(top[0].postedAt)}.`,
      figures: top.map((t) => ({ label: `${t.merchant} · ${formatDateShort(t.postedAt)}`, value: formatINR(t.amount) })),
      citations: top.map((t) => ({ label: t.id, detail: `${t.merchant}, ${t.method.replace("_", " ").toLowerCase()}`, href: `/transactions?q=${encodeURIComponent(t.merchant)}` })),
      assumptions: ["Expenses exclude transfers between your own accounts, investments and EMIs.", ...staleNote],
    };
  }

  if (/\b(income|earn|earned|salary|received)\b/.test(lower)) {
    const total = txns.reduce((s, t) => s + incomeOf(t), 0);
    return {
      kind: "calculation",
      label: "FACTUAL",
      answer: `You received ${formatINR(total)} in income ${periodLabel.toLowerCase()}.`,
      figures: summarizeBy(txns.filter((t) => incomeOf(t) > 0), incomeOf),
      citations: [{ label: `${txns.filter((t) => incomeOf(t) > 0).length} credit transactions`, detail: `${formatDateShort(from)} – ${formatDateShort(to)}`, href }],
      assumptions: ["Income includes salary, rent received, interest and dividends. Transfers between your accounts are excluded.", ...staleNote],
    };
  }

  if (/\b(spend|spent|spending|expense|expenses|cost|paid|pay)\b/.test(lower) || f.merchant || f.categories?.length) {
    const spendTx = txns.filter((t) => spendOf(t) !== 0);
    const total = spendTx.reduce((s, t) => s + spendOf(t), 0);
    const what = f.merchant ? `at ${knownMerchants(userId).find((m) => m.toLowerCase() === f.merchant) ?? f.merchant}` : f.categories?.length ? `on ${f.categories.join(", ")}` : "in total";
    if (!spendTx.length) return nothingFound(periodLabel, staleNote);
    return {
      kind: "calculation",
      label: "FACTUAL",
      answer: `You spent ${formatINR(total)} ${what} ${periodLabel.toLowerCase()}, across ${spendTx.length} transaction${spendTx.length === 1 ? "" : "s"}.`,
      figures: summarizeBy(spendTx, spendOf),
      citations: [{ label: `${spendTx.length} transactions`, detail: `${parsed.understood.join(" · ") || "This month"}`, href }],
      assumptions: ["Spend = posted expenses minus refunds. Failed and pending payments are excluded.", ...staleNote],
    };
  }

  return {
    kind: "unknown",
    label: "FACTUAL",
    answer: "I can answer questions about your own data: net worth, allocation, spending by category or merchant, income, largest expenses, debts and investment performance.",
    figures: [],
    citations: [],
    assumptions: [],
  };
}

function summarizeBy(txns: ReturnType<ReturnType<typeof repo>["listTransactions"]>, f: (t: (typeof txns)[number]) => number) {
  const m = new Map<string, number>();
  for (const t of txns) m.set(t.merchant, (m.get(t.merchant) ?? 0) + f(t));
  return [...m.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([label, v]) => ({ label, value: formatINR(v) }));
}

function nothingFound(period: string, stale: string[]): AssistantAnswer {
  return {
    kind: "calculation",
    label: "FACTUAL",
    answer: `I found no matching transactions for ${period.toLowerCase()}.`,
    figures: [],
    citations: [],
    assumptions: stale,
  };
}

function staleAccounts(userId: string): string[] {
  return repo()
    .listAccounts(userId)
    .filter((a) => a.status === "ERROR" || a.status === "DISCONNECTED")
    .map((a) => `${a.name} last synced ${formatDateShort(a.lastSyncedAt)}. Later activity on it is not included.`);
}
