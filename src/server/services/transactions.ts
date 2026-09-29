import "server-only";
import { istDayKey } from "@/lib/dates";
import { audit } from "@/server/audit/audit";
import { NotFoundError, repo } from "@/server/repo/repository";
import { parseQuery, type TxFilter } from "./nl-query";
import { lookups, toView } from "./views";

export function knownMerchants(userId: string): string[] {
  return [...new Set(repo().listTransactions(userId).map((t) => t.merchant))];
}

export function queryTransactions(
  userId: string,
  opts: { q?: string; filter?: TxFilter; limit?: number; offset?: number },
) {
  const parsed = opts.q ? parseQuery(opts.q, knownMerchants(userId)) : { filter: {}, understood: [] as string[] };
  const f: TxFilter = { ...parsed.filter, ...stripUndefined(opts.filter ?? {}) };
  const l = lookups(userId);
  const text = f.text?.toLowerCase();

  const rows = repo()
    .listTransactions(userId)
    .filter((t) => {
      if (f.merchant && t.merchant.toLowerCase() !== f.merchant) return false;
      if (f.categories?.length && !f.categories.includes(t.categoryId)) return false;
      if (f.methods?.length && !f.methods.includes(t.method)) return false;
      if (f.types?.length && !f.types.includes(t.type)) return false;
      if (f.accounts?.length && !f.accounts.includes(t.accountId)) return false;
      if (f.direction && t.direction !== f.direction) return false;
      if (f.min !== undefined && t.amount < f.min) return false;
      if (f.max !== undefined && t.amount > f.max) return false;
      if (f.from || f.to) {
        const d = istDayKey(t.postedAt);
        if (f.from && d < f.from) return false;
        if (f.to && d > f.to) return false;
      }
      if (text) {
        const hay = `${t.merchant} ${t.notes ?? ""} ${t.referenceId ?? ""} ${l.categories.get(t.categoryId)?.name ?? ""}`.toLowerCase();
        if (!hay.includes(text)) return false;
      }
      return true;
    });

  let debit = 0;
  let credit = 0;
  for (const t of rows) {
    if (t.status !== "POSTED") continue;
    if (t.direction === "DEBIT") debit += t.amount;
    else credit += t.amount;
  }
  const offset = opts.offset ?? 0;
  const limit = Math.min(opts.limit ?? 5000, 5000);
  return {
    total: rows.length,
    totals: { debit, credit },
    understood: parsed.understood,
    appliedFilter: f,
    items: rows.slice(offset, offset + limit).map((t) => toView(t, l)),
  };
}

export function updateTransaction(userId: string, id: string, patch: { categoryId?: string; notes?: string }) {
  const r = repo();
  const before = r.getTransaction(userId, id);
  if (!before) throw new NotFoundError("Transaction");
  if (patch.categoryId && !r.listCategories(userId).some((c) => c.id === patch.categoryId)) throw new NotFoundError("Category");
  const prevCat = before.categoryId;
  const t = r.updateTransaction(userId, id, patch);
  audit(userId, "transaction.updated", {
    target: id,
    metadata: { categoryFrom: prevCat, categoryTo: t.categoryId, notesChanged: patch.notes !== undefined },
  });
  return toView(t, lookups(userId));
}

function stripUndefined<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length))) as Partial<T>;
}
