/** Spending / cash-flow analytics over normalized transactions. Amounts in paise. */

import type { Transaction } from "@/server/domain/types";
import { istMonthKey } from "@/lib/dates";

/** Consumption. EMIs are tracked separately (they partly repay principal). */
export const SPEND_TYPES = new Set(["EXPENSE"]);
export const INCOME_TYPES = new Set(["INCOME", "INTEREST", "DIVIDEND"]);

export function isCountable(t: Transaction): boolean {
  return t.status === "POSTED";
}

/** Net spend for a transaction: expenses minus refunds. */
export function spendOf(t: Transaction): number {
  if (!isCountable(t)) return 0;
  if (SPEND_TYPES.has(t.type) && t.direction === "DEBIT") return t.amount;
  if (t.type === "REFUND" && t.direction === "CREDIT") return -t.amount;
  return 0;
}

export function incomeOf(t: Transaction): number {
  if (!isCountable(t)) return 0;
  return INCOME_TYPES.has(t.type) && t.direction === "CREDIT" ? t.amount : 0;
}

export function emiOf(t: Transaction): number {
  if (!isCountable(t)) return 0;
  return t.type === "EMI" && t.direction === "DEBIT" ? t.amount : 0;
}

export function investedOf(t: Transaction): number {
  if (!isCountable(t)) return 0;
  return t.type === "INVESTMENT" && t.direction === "DEBIT" ? t.amount : 0;
}

export interface MonthFlow {
  month: string;
  income: number;
  spend: number;
  emi: number;
  invested: number;
  /** income − spend − EMIs */
  net: number;
  savingsRate: number;
}

export function monthlyFlows(txns: Transaction[], months: string[]): MonthFlow[] {
  const map = new Map(months.map((m) => [m, { income: 0, spend: 0, emi: 0, invested: 0 }]));
  for (const t of txns) {
    const row = map.get(istMonthKey(t.postedAt));
    if (!row) continue;
    row.income += incomeOf(t);
    row.spend += spendOf(t);
    row.emi += emiOf(t);
    row.invested += investedOf(t);
  }
  return months.map((month) => {
    const r = map.get(month)!;
    const net = r.income - r.spend - r.emi;
    return { month, ...r, net, savingsRate: r.income ? net / r.income : 0 };
  });
}

export interface RecurringSeries {
  key: string;
  merchant: string;
  categoryId: string;
  cadence: "MONTHLY" | "YEARLY";
  averageAmount: number;
  lastAmount: number;
  lastDate: string;
  occurrences: number;
  monthlyEquivalent: number;
  type: Transaction["type"];
}

/**
 * Recurring detection: groups debits by normalized merchant and flags series whose
 * gaps are consistently ~monthly (26–35 days) or ~yearly (350–380 days) with stable
 * amounts (coefficient of variation < 25%). Heuristic, explainable, no ML.
 */
export function detectRecurring(txns: Transaction[]): RecurringSeries[] {
  const groups = new Map<string, Transaction[]>();
  for (const t of txns) {
    if (t.direction !== "DEBIT" || !isCountable(t)) continue;
    if (!SPEND_TYPES.has(t.type) && t.type !== "EMI" && t.type !== "INVESTMENT") continue;
    const key = t.merchant.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const arr = groups.get(key) ?? [];
    arr.push(t);
    groups.set(key, arr);
  }
  const out: RecurringSeries[] = [];
  for (const [key, list] of groups) {
    if (list.length < 2) continue;
    list.sort((a, b) => a.postedAt.localeCompare(b.postedAt));
    const gaps: number[] = [];
    for (let i = 1; i < list.length; i++) {
      gaps.push((Date.parse(list[i].postedAt) - Date.parse(list[i - 1].postedAt)) / 86_400_000);
    }
    const monthly = gaps.filter((g) => g >= 26 && g <= 35).length;
    const yearly = gaps.filter((g) => g >= 350 && g <= 380).length;
    const amounts = list.map((t) => t.amount);
    const mean = amounts.reduce((s, a) => s + a, 0) / amounts.length;
    const sd = Math.sqrt(amounts.reduce((s, a) => s + (a - mean) ** 2, 0) / amounts.length);
    const cv = mean ? sd / mean : 1;
    let cadence: RecurringSeries["cadence"] | null = null;
    if (list.length >= 3 && monthly / gaps.length >= 0.7 && cv < 0.25) cadence = "MONTHLY";
    else if (yearly >= 1 && yearly / gaps.length >= 0.7 && cv < 0.25) cadence = "YEARLY";
    if (!cadence) continue;
    const last = list[list.length - 1];
    // Stale series (no charge in ~2 cycles) are no longer considered active.
    const staleDays = cadence === "MONTHLY" ? 70 : 800;
    if ((Date.now() - Date.parse(last.postedAt)) / 86_400_000 > staleDays) continue;
    out.push({
      key,
      merchant: last.merchant,
      categoryId: last.categoryId,
      cadence,
      averageAmount: Math.round(mean),
      lastAmount: last.amount,
      lastDate: last.postedAt,
      occurrences: list.length,
      monthlyEquivalent: Math.round(cadence === "MONTHLY" ? mean : mean / 12),
      type: last.type,
    });
  }
  return out.sort((a, b) => b.monthlyEquivalent - a.monthlyEquivalent);
}
