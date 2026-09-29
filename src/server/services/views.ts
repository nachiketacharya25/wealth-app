import "server-only";
import type { Account, Category, Transaction } from "@/server/domain/types";
import { repo } from "@/server/repo/repository";

export interface TransactionView extends Transaction {
  accountName: string;
  accountMask?: string;
  institution: string;
  categoryName: string;
  categoryColor: string;
  sourceName: string;
}

export function lookups(userId: string) {
  const r = repo();
  const accounts = new Map<string, Account>(r.listAccounts(userId).map((a) => [a.id, a]));
  const categories = new Map<string, Category>(r.listCategories(userId).map((c) => [c.id, c]));
  const sources = new Map(r.dataSources().map((d) => [d.id, d]));
  return { accounts, categories, sources };
}

export function toView(t: Transaction, l: ReturnType<typeof lookups>): TransactionView {
  const a = l.accounts.get(t.accountId);
  const c = l.categories.get(t.categoryId);
  return {
    ...t,
    accountName: a?.name ?? "Unknown account",
    accountMask: a?.maskedNumber?.slice(-4),
    institution: a?.institution ?? "",
    categoryName: c?.name ?? "Uncategorized",
    categoryColor: c?.color ?? "#8b8f98",
    sourceName: l.sources.get(t.dataSourceId)?.name ?? "Unknown source",
  };
}

/** Response meta: every payload states its data mode and sources. */
export function meta(sourceIds?: string[]) {
  const all = repo().dataSources();
  const used = sourceIds ? all.filter((s) => sourceIds.includes(s.id)) : all;
  const modes = new Set(used.map((s) => s.mode));
  return {
    generatedAt: new Date().toISOString(),
    dataMode: modes.has("DEMO") ? "DEMO" : modes.has("DELAYED") ? "DELAYED" : "LIVE",
    sources: used.map((s) => ({ id: s.id, name: s.name, mode: s.mode, attribution: s.attribution })),
  };
}
