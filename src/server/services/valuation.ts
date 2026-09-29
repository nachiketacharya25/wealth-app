import "server-only";
/**
 * Valuation engine: the one place that turns primary records (transactions, lots,
 * valuations, loan terms, prices) into balances, positions and net-worth snapshots.
 * Every figure the UI shows is derived here — never stored, never typed in.
 */
import { addDays, addMonths, istDayKey } from "@/lib/dates";
import { allocationClassOf } from "@/server/domain/categories";
import type { Account, Asset, AssetCategory, Holding, Liability, Transaction } from "@/server/domain/types";
import { amortizationSchedule, emiAmount, outstandingOn, type ScheduleRow } from "@/server/finance/amortization";
import { xirr } from "@/server/finance/returns";
import { instrument } from "@/server/providers/market/instruments";
import { marketData } from "@/server/providers/registry";
import { repo } from "@/server/repo/repository";

export const HISTORY_START = "2021-07-01";

/* ─────────────────────────────── Primitives ─────────────────────────────── */

export function signedForAccount(account: Pick<Account, "group">, t: Transaction): number {
  if (t.status !== "POSTED") return 0;
  if (account.group === "CREDIT_CARD") return t.direction === "DEBIT" ? t.amount : -t.amount;
  return t.direction === "CREDIT" ? t.amount : -t.amount;
}

export function holdingQtyOn(h: Holding, day: string): number {
  let q = 0;
  for (const l of h.lots) if (l.date <= day) q += l.quantity;
  return q;
}

export function avgCost(h: Holding): number {
  const q = h.lots.reduce((s, l) => s + l.quantity, 0);
  return q ? h.lots.reduce((s, l) => s + l.quantity * l.price, 0) / q : 0;
}

export function assetValueOn(a: Asset, day: string): number {
  const v = a.valuations;
  if (!v.length || day < v[0].date) return 0;
  if (day >= v[v.length - 1].date) return v[v.length - 1].value;
  for (let i = 1; i < v.length; i++) {
    if (day <= v[i].date) {
      const a0 = v[i - 1];
      const a1 = v[i];
      const span = Date.parse(a1.date) - Date.parse(a0.date);
      const f = span ? (Date.parse(day) - Date.parse(a0.date)) / span : 1;
      return Math.round(a0.value + f * (a1.value - a0.value));
    }
  }
  return v[v.length - 1].value;
}

export function currentAssetValue(a: Asset): number {
  return a.valuations.at(-1)?.value ?? 0;
}

export function loanSchedule(l: Liability): ScheduleRow[] {
  const firstEmi = addMonths(l.startDate, 1).slice(0, 8) + String(l.emiDay).padStart(2, "0");
  return amortizationSchedule(l.principal, l.interestRateBps, l.tenureMonths, firstEmi);
}

export function liabilityOutstandingOn(l: Liability, day: string): number {
  if (day < l.startDate) return 0;
  if (l.fixedOutstanding !== undefined) return l.fixedOutstanding;
  return outstandingOn(loanSchedule(l), l.principal, day);
}

export function liabilityEmi(l: Liability): number {
  if (l.fixedOutstanding !== undefined) return l.fixedOutstanding;
  return emiAmount(l.principal, l.interestRateBps, l.tenureMonths);
}

/* ───────────────────────────── Live positions ───────────────────────────── */

export interface PositionView {
  holdingId: string;
  accountId: string;
  symbol: string;
  name: string;
  exchange: string;
  isin?: string;
  assetClass: "EQUITY" | "ETF" | "MUTUAL_FUND";
  sector: string;
  quantity: number;
  avgCost: number;
  price: number;
  prevClose: number;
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
  priceAsOf: string;
}

export function livePositions(userId: string, at = new Date()): PositionView[] {
  const md = marketData();
  const today = istDayKey(at);
  const out: PositionView[] = [];
  for (const h of repo().listHoldings(userId)) {
    const qty = holdingQtyOn(h, today);
    if (qty <= 0) continue;
    const spec = instrument(h.symbol);
    const q = md.getQuote(h.symbol, at);
    const cost = avgCost(h);
    const invested = Math.round(qty * cost);
    const value = Math.round(qty * q.price);
    const flows = h.lots.map((l) => ({ date: l.date, amount: -l.quantity * l.price }));
    flows.push({ date: today, amount: value });
    out.push({
      holdingId: h.id,
      accountId: h.accountId,
      symbol: h.symbol,
      name: spec.name,
      exchange: spec.exchange,
      isin: spec.isin,
      assetClass: spec.assetClass,
      sector: spec.sector,
      quantity: qty,
      avgCost: cost,
      price: q.price,
      prevClose: q.prevClose,
      invested,
      value,
      pnl: value - invested,
      pnlPct: invested ? (value - invested) / invested : 0,
      dayChange: Math.round(qty * (q.price - q.prevClose)),
      dayChangePct: q.changePct,
      weight: 0,
      xirr: xirr(flows),
      firstBuy: h.lots[0]?.date ?? today,
      lots: h.lots.length,
      priceAsOf: q.asOf,
    });
  }
  const total = out.reduce((s, p) => s + p.value, 0);
  for (const p of out) p.weight = total ? p.value / total : 0;
  return out.sort((a, b) => b.value - a.value);
}

/* ─────────────────────── Balance histories (cached) ─────────────────────── */

interface Ctx {
  key: string;
  today: string;
  accounts: Account[];
  assets: Asset[];
  liabilities: Liability[];
  holdings: Holding[];
  /** account → day → end-of-day balance */
  eod: Map<string, Map<string, number>>;
  /** account → posted transactions sorted desc */
  txDesc: Map<string, Transaction[]>;
  schedules: Map<string, ScheduleRow[]>;
  daily: DailyPoint[] | null;
}

export interface DailyPoint {
  day: string;
  assets: number;
  liabilities: number;
  netWorth: number;
  byCategory: Partial<Record<AssetCategory, number>>;
}

const g = globalThis as unknown as { __meridianCtx?: Map<string, Ctx> };
const ctxCache = (g.__meridianCtx ??= new Map());

function context(userId: string, now: Date): Ctx {
  const r = repo();
  const today = istDayKey(now);
  const key = `${userId}|${r.rev}|${today}`;
  const hit = ctxCache.get(userId);
  if (hit && hit.key === key) return hit;

  const accounts = r.listAccounts(userId);
  const txns = r.listTransactions(userId); // already sorted desc
  const txDesc = new Map<string, Transaction[]>();
  for (const t of txns) {
    if (t.status !== "POSTED") continue;
    const arr = txDesc.get(t.accountId) ?? [];
    arr.push(t);
    txDesc.set(t.accountId, arr);
  }
  const eod = new Map<string, Map<string, number>>();
  for (const a of accounts) {
    if (a.group !== "BANK" && a.group !== "CREDIT_CARD") continue;
    const list = txDesc.get(a.id) ?? [];
    const m = new Map<string, number>();
    let bal = a.balance;
    let i = 0;
    for (let d = today; d >= HISTORY_START; d = addDays(d, -1)) {
      while (i < list.length && istDayKey(list[i].postedAt) > d) {
        bal -= signedForAccount(a, list[i]);
        i++;
      }
      m.set(d, bal);
    }
    eod.set(a.id, m);
  }
  const liabilities = r.listLiabilities(userId);
  const ctx: Ctx = {
    key,
    today,
    accounts,
    assets: r.listAssets(userId),
    liabilities,
    holdings: r.listHoldings(userId),
    eod,
    txDesc,
    schedules: new Map(liabilities.filter((l) => l.fixedOutstanding === undefined).map((l) => [l.id, loanSchedule(l)])),
    daily: null,
  };
  ctxCache.set(userId, ctx);
  return ctx;
}

function loanOutstanding(ctx: Ctx, l: Liability, day: string) {
  if (day < l.startDate) return 0;
  if (l.fixedOutstanding !== undefined) return l.fixedOutstanding;
  return outstandingOn(ctx.schedules.get(l.id)!, l.principal, day);
}

/** Balance of an account at an arbitrary instant (for intraday series). */
function balanceAt(ctx: Ctx, a: Account, at: number): number {
  let bal = a.balance;
  for (const t of ctx.txDesc.get(a.id) ?? []) {
    if (Date.parse(t.postedAt) <= at) break;
    bal -= signedForAccount(a, t);
  }
  return bal;
}

function add(map: Partial<Record<AssetCategory, number>>, k: AssetCategory, v: number) {
  if (v) map[k] = (map[k] ?? 0) + v;
}

/** End-of-day snapshots for every day since HISTORY_START (cached per data revision). */
export function dailySnapshots(userId: string, now = new Date()): DailyPoint[] {
  const ctx = context(userId, now);
  if (ctx.daily) return ctx.daily;
  const md = marketData();
  const out: DailyPoint[] = [];
  const cards = ctx.accounts.filter((a) => a.group === "CREDIT_CARD");
  const banks = ctx.accounts.filter((a) => a.group === "BANK");
  for (let d = HISTORY_START; d < ctx.today; d = addDays(d, 1)) {
    const by: Partial<Record<AssetCategory, number>> = {};
    for (const a of banks) add(by, "CASH_BANK", ctx.eod.get(a.id)?.get(d) ?? 0);
    for (const h of ctx.holdings) {
      const q = holdingQtyOn(h, d);
      if (q > 0) add(by, instrument(h.symbol).assetClass as AssetCategory, Math.round(q * md.getCloseOn(h.symbol, d)));
    }
    for (const a of ctx.assets) add(by, a.category, assetValueOn(a, d));
    let liabilities = 0;
    for (const a of cards) liabilities += Math.max(0, ctx.eod.get(a.id)?.get(d) ?? 0);
    for (const l of ctx.liabilities) liabilities += loanOutstanding(ctx, l, d);
    const assets = Object.values(by).reduce((s, v) => s + (v ?? 0), 0);
    out.push({ day: d, assets, liabilities, netWorth: assets - liabilities, byCategory: by });
  }
  ctx.daily = out;
  return out;
}

/** Snapshot at an instant, valuing listed securities at the (demo) quote for that instant. */
export function snapshotAt(userId: string, at: Date): DailyPoint {
  const ctx = context(userId, new Date());
  const md = marketData();
  const day = istDayKey(at);
  const t = at.getTime();
  const by: Partial<Record<AssetCategory, number>> = {};
  for (const a of ctx.accounts) if (a.group === "BANK") add(by, "CASH_BANK", balanceAt(ctx, a, t));
  for (const h of ctx.holdings) {
    const q = holdingQtyOn(h, day);
    if (q > 0) add(by, instrument(h.symbol).assetClass as AssetCategory, Math.round(q * md.getQuote(h.symbol, at).price));
  }
  for (const a of ctx.assets) add(by, a.category, assetValueOn(a, day));
  let liabilities = 0;
  for (const a of ctx.accounts) if (a.group === "CREDIT_CARD") liabilities += Math.max(0, balanceAt(ctx, a, t));
  for (const l of ctx.liabilities) liabilities += loanOutstanding(ctx, l, day);
  const assets = Object.values(by).reduce((s, v) => s + (v ?? 0), 0);
  return { day, assets, liabilities, netWorth: assets - liabilities, byCategory: by };
}

export function allocationOf(by: Partial<Record<AssetCategory, number>>) {
  const classes = new Map<string, number>();
  for (const [k, v] of Object.entries(by)) {
    const c = allocationClassOf(k as AssetCategory);
    classes.set(c, (classes.get(c) ?? 0) + (v ?? 0));
  }
  return classes;
}
