import "server-only";
import { addDays, addMonths, istDayKey } from "@/lib/dates";
import { audit } from "@/server/audit/audit";
import { ASSET_CATEGORY_LABEL, allocationClassOf } from "@/server/domain/categories";
import type { Asset, AssetCategory, Liability } from "@/server/domain/types";
import { marketData } from "@/server/providers/registry";
import { NotFoundError, repo } from "@/server/repo/repository";
import { randomToken } from "@/server/security/crypto";
import { assetValueOn, currentAssetValue, dailySnapshots, holdingQtyOn, livePositions } from "./valuation";

export interface AssetRow {
  id: string;
  name: string;
  category: AssetCategory;
  categoryLabel: string;
  allocationClass: string;
  institution: string;
  source: "CONNECTED" | "MANUAL";
  sourceName: string;
  value: number;
  purchaseValue: number | null;
  gain: number | null;
  gainPct: number | null;
  allocation: number;
  lastUpdatedAt: string;
  history: number[];
  editable: boolean;
  notes?: string;
  acquiredAt?: string;
}

export class ValidationError extends Error {}

function monthlyPoints(today: string, n = 13): string[] {
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? today : addMonths(today, i - n + 1)));
}

export function listAssets(userId: string, now = new Date()) {
  const r = repo();
  const today = istDayKey(now);
  const points = monthlyPoints(today);
  const sources = new Map(r.dataSources().map((d) => [d.id, d.name]));
  const md = marketData();
  const rows: AssetRow[] = [];
  const daily = dailySnapshots(userId, now);
  void daily; // warms the balance-history cache used below

  // Bank accounts (connected)
  for (const a of r.listAccounts(userId).filter((x) => x.group === "BANK")) {
    const hist = points.map((d) => {
      if (d === today) return a.balance;
      let bal = a.balance;
      for (const t of r.listTransactions(userId)) {
        if (t.accountId !== a.id || t.status !== "POSTED") continue;
        if (istDayKey(t.postedAt) <= d) break;
        bal -= t.direction === "CREDIT" ? t.amount : -t.amount;
      }
      return bal;
    });
    rows.push({
      id: a.id, name: a.name, category: "CASH_BANK", categoryLabel: "Bank account", allocationClass: allocationClassOf("CASH_BANK"),
      institution: `${a.institution} · ${a.maskedNumber ?? ""}`, source: "CONNECTED", sourceName: sources.get(a.dataSourceId) ?? "",
      value: a.balance, purchaseValue: null, gain: null, gainPct: null, allocation: 0, lastUpdatedAt: a.lastSyncedAt, history: hist, editable: false,
    });
  }

  // Investment accounts, one row per account × instrument class
  const positions = livePositions(userId, now);
  const holdings = r.listHoldings(userId);
  const groups = new Map<string, typeof positions>();
  for (const p of positions) {
    const k = `${p.accountId}|${p.assetClass}`;
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  for (const [k, ps] of groups) {
    const [accountId, cls] = k.split("|") as [string, "EQUITY" | "ETF" | "MUTUAL_FUND"];
    const acct = r.getAccount(userId, accountId);
    const value = ps.reduce((s, p) => s + p.value, 0);
    const invested = ps.reduce((s, p) => s + p.invested, 0);
    const syms = new Set(ps.map((p) => p.symbol));
    const hist = points.map((d) =>
      d === today
        ? value
        : Math.round(holdings.filter((h) => syms.has(h.symbol) && h.accountId === accountId).reduce((s, h) => s + holdingQtyOn(h, d) * md.getCloseOn(h.symbol, d), 0)),
    );
    rows.push({
      id: `${accountId}-${cls.toLowerCase()}`,
      name: `${acct?.institution ?? "Investments"} · ${ASSET_CATEGORY_LABEL[cls]}`,
      category: cls, categoryLabel: ASSET_CATEGORY_LABEL[cls], allocationClass: allocationClassOf(cls),
      institution: `${ps.length} holding${ps.length === 1 ? "" : "s"}`, source: "CONNECTED", sourceName: sources.get(acct?.dataSourceId ?? "") ?? "",
      value, purchaseValue: invested, gain: value - invested, gainPct: invested ? (value - invested) / invested : 0, allocation: 0,
      lastUpdatedAt: acct?.lastSyncedAt ?? now.toISOString(), history: hist, editable: false,
    });
  }

  // Stored assets (FDs, property, gold, retirement, manual)
  for (const a of r.listAssets(userId)) {
    const value = currentAssetValue(a);
    rows.push({
      id: a.id, name: a.name, category: a.category, categoryLabel: ASSET_CATEGORY_LABEL[a.category], allocationClass: allocationClassOf(a.category),
      institution: a.institution, source: a.source, sourceName: sources.get(a.dataSourceId) ?? "",
      value, purchaseValue: a.purchaseValue, gain: value - a.purchaseValue, gainPct: a.purchaseValue ? (value - a.purchaseValue) / a.purchaseValue : 0,
      allocation: 0, lastUpdatedAt: a.lastUpdatedAt, history: points.map((d) => assetValueOn(a, d)), editable: a.source === "MANUAL", notes: a.notes, acquiredAt: a.acquiredAt,
    });
  }

  const total = rows.reduce((s, x) => s + x.value, 0);
  for (const row of rows) row.allocation = total ? row.value / total : 0;
  rows.sort((a, b) => b.value - a.value);
  return {
    rows,
    totals: {
      value: total,
      connected: rows.filter((x) => x.source === "CONNECTED").reduce((s, x) => s + x.value, 0),
      manual: rows.filter((x) => x.source === "MANUAL").reduce((s, x) => s + x.value, 0),
    },
    months: points,
  };
}

export interface NewAssetInput {
  name: string;
  category: AssetCategory;
  institution?: string;
  purchaseValue: number;
  currentValue: number;
  acquiredAt: string;
  notes?: string;
}

export function addManualAsset(userId: string, input: NewAssetInput, now = new Date()): Asset {
  const today = istDayKey(now);
  if (input.acquiredAt > today) throw new ValidationError("Acquisition date cannot be in the future");
  const valuations = input.acquiredAt === today
    ? [{ date: today, value: input.currentValue }]
    : [{ date: input.acquiredAt, value: input.purchaseValue }, { date: today, value: input.currentValue }];
  const asset: Asset = {
    id: `ast_${randomToken(8)}`,
    userId,
    name: input.name,
    category: input.category,
    institution: input.institution || "Manual",
    source: "MANUAL",
    dataSourceId: "ds_manual",
    acquiredAt: input.acquiredAt,
    purchaseValue: input.purchaseValue,
    valuations,
    notes: input.notes,
    lastUpdatedAt: now.toISOString(),
  };
  repo().addAsset(userId, asset);
  audit(userId, "asset.created", { target: asset.id, metadata: { category: asset.category } });
  return asset;
}

export function revalueAsset(userId: string, id: string, value: number, now = new Date()) {
  const r = repo();
  const a = r.listAssets(userId).find((x) => x.id === id);
  if (!a) throw new NotFoundError("Asset");
  if (a.source !== "MANUAL") throw new ValidationError("Connected assets are valued by their provider");
  const today = istDayKey(now);
  const valuations = a.valuations.filter((v) => v.date !== today).concat({ date: today, value });
  r.updateAsset(userId, id, { valuations, lastUpdatedAt: now.toISOString() });
  audit(userId, "asset.revalued", { target: id });
}

export function deleteManualAsset(userId: string, id: string) {
  const r = repo();
  const a = r.listAssets(userId).find((x) => x.id === id);
  if (!a) throw new NotFoundError("Asset");
  if (a.source !== "MANUAL") throw new ValidationError("Connected assets are removed by disconnecting their account");
  r.deleteAsset(userId, id);
  audit(userId, "asset.deleted", { target: id, metadata: { category: a.category } });
}

export function addManualLiability(
  userId: string,
  input: { name: string; type: Liability["type"]; institution: string; principal: number; interestRateBps: number; tenureMonths: number; startDate: string; emiDay: number; outstanding?: number },
  now = new Date(),
): Liability {
  if (input.startDate > addDays(istDayKey(now), 0)) throw new ValidationError("Start date cannot be in the future");
  const l: Liability = {
    id: `lia_${randomToken(8)}`,
    userId,
    name: input.name,
    type: input.type,
    institution: input.institution,
    source: "MANUAL",
    dataSourceId: "ds_manual",
    principal: input.principal,
    interestRateBps: input.interestRateBps,
    tenureMonths: input.tenureMonths,
    startDate: input.startDate,
    emiDay: input.emiDay,
    fixedOutstanding: input.outstanding,
    lastUpdatedAt: now.toISOString(),
  };
  repo().addLiability(userId, l);
  audit(userId, "liability.created", { target: l.id, metadata: { type: l.type } });
  return l;
}
