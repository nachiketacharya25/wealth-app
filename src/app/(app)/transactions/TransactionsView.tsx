"use client";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Download, Search, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import useSWRInfinite from "swr/infinite";
import { ExpandableRow, type TxView } from "@/components/transactions/TransactionRow";
import { Card, EmptyState, ErrorState, PageHeader, Skeleton } from "@/components/ui/primitives";
import { fetcher, useApi } from "@/lib/api";
import { formatINR } from "@/lib/format";

interface Page {
  total: number;
  totals: { debit: number; credit: number };
  understood: string[];
  items: TxView[];
}

const PAGE = 250;

const METHOD_CHIPS = [
  { id: "UPI", label: "UPI" },
  { id: "CREDIT_CARD", label: "Credit card" },
  { id: "DEBIT_CARD", label: "Debit card" },
  { id: "BANK_TRANSFER", label: "Bank transfer" },
  { id: "CASH", label: "Cash" },
  { id: "INVESTMENT", label: "Investment" }, // a transaction type, filtered via `types`
] as const;

const TYPES = ["INCOME", "EXPENSE", "TRANSFER", "INVESTMENT", "WITHDRAWAL", "REFUND", "EMI", "INTEREST", "DIVIDEND"];

function isoDay(d: Date) {
  return new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}
function presetRange(p: string): { from?: string; to?: string } {
  const now = new Date();
  const today = isoDay(now);
  const ms = today.slice(0, 8) + "01";
  if (p === "month") return { from: ms, to: today };
  if (p === "last") {
    const d = new Date(ms + "T00:00:00Z");
    d.setUTCMonth(d.getUTCMonth() - 1);
    const end = new Date(new Date(ms + "T00:00:00Z").getTime() - 86_400_000);
    return { from: d.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
  }
  if (p === "90d") return { from: isoDay(new Date(now.getTime() - 89 * 86_400_000)), to: today };
  if (p === "12m") return { from: isoDay(new Date(now.getTime() - 364 * 86_400_000)), to: today };
  return {};
}

function TransactionsInner() {
  const params = useSearchParams();
  const router = useRouter();
  const [input, setInput] = useState(params.get("q") ?? "");
  const [q, setQ] = useState(params.get("q") ?? "");
  const [chips, setChips] = useState<string[]>([]);
  const [category, setCategory] = useState(params.get("category") ?? "");
  const [account, setAccount] = useState("");
  const [type, setType] = useState("");
  const [preset, setPreset] = useState(params.get("from") ? "custom" : "all");
  const [from, setFrom] = useState(params.get("from") ?? "");
  const [to, setTo] = useState(params.get("to") ?? "");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [open, setOpen] = useState<string | null>(params.get("focus"));
  const focusId = params.get("focus");

  // Debounce free-text / natural-language search
  useEffect(() => {
    const t = setTimeout(() => setQ(input.trim()), 250);
    return () => clearTimeout(t);
  }, [input]);

  // Keep the URL shareable
  useEffect(() => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    if (category) sp.set("category", category);
    if (preset === "custom" && from) sp.set("from", from);
    if (preset === "custom" && to) sp.set("to", to);
    router.replace(`/transactions${sp.toString() ? `?${sp}` : ""}`, { scroll: false });
  }, [q, category, from, to, preset, router]);

  const range = preset === "custom" ? { from: from || undefined, to: to || undefined } : presetRange(preset);
  const query = useMemo(() => {
    const sp = new URLSearchParams();
    if (q) sp.set("q", q);
    const methods = chips.filter((c) => c !== "INVESTMENT");
    if (methods.length) sp.set("methods", methods.join(","));
    const types = [...(chips.includes("INVESTMENT") ? ["INVESTMENT"] : []), ...(type ? [type] : [])];
    if (types.length) sp.set("types", types.join(","));
    if (category) sp.set("categories", category);
    if (account) sp.set("accounts", account);
    if (range.from) sp.set("from", range.from);
    if (range.to) sp.set("to", range.to);
    if (min) sp.set("min", min);
    if (max) sp.set("max", max);
    return sp.toString();
  }, [q, chips, type, category, account, range.from, range.to, min, max]);

  const { data, error, size, setSize, isValidating, mutate } = useSWRInfinite<Page>(
    (i, prev) => (prev && prev.items.length < PAGE ? null : `/api/v1/transactions?${query}&limit=${PAGE}&offset=${i * PAGE}`),
    fetcher,
    { revalidateFirstPage: false, keepPreviousData: true },
  );
  const { data: categories } = useApi<{ id: string; name: string; kind: string }[]>("/api/v1/categories");
  const { data: accounts } = useApi<{ groups: { accounts: { id: string; name: string }[] }[] }>("/api/v1/accounts");

  const rows = useMemo(() => data?.flatMap((p) => p.items) ?? [], [data]);
  const head = data?.[0];
  const total = head?.total ?? 0;

  const scroller = useRef<HTMLDivElement>(null);
  const v = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => 58,
    overscan: 12,
    getItemKey: (i) => rows[i].id,
  });
  const items = v.getVirtualItems();

  // Infinite paging: fetch the next page as the user nears the end
  useEffect(() => {
    const last = items.at(-1);
    if (last && last.index >= rows.length - 30 && rows.length < total && !isValidating) void setSize(size + 1);
  }, [items, rows.length, total, isValidating, setSize, size]);

  // Scroll a focused transaction (from ⌘K) into view once
  const focused = useRef(false);
  useEffect(() => {
    if (!focusId || focused.current) return;
    const idx = rows.findIndex((r) => r.id === focusId);
    if (idx >= 0) {
      focused.current = true;
      v.scrollToIndex(idx, { align: "center" });
    }
  }, [focusId, rows, v]);

  const onUpdated = (t: TxView) => {
    void mutate((pages) => pages?.map((p) => ({ ...p, items: p.items.map((x) => (x.id === t.id ? t : x)) })), { revalidate: false });
  };

  const clearAll = () => {
    setInput("");
    setChips([]);
    setCategory("");
    setAccount("");
    setType("");
    setPreset("all");
    setFrom("");
    setTo("");
    setMin("");
    setMax("");
  };

  const exportCsv = () => {
    const header = ["Date", "Merchant", "Category", "Type", "Method", "Account", "Direction", "Amount (INR)", "Status", "Reference"];
    const lines = rows.map((t) => [t.postedAt, t.merchant, t.categoryName, t.type, t.method, t.accountName, t.direction, (t.amount / 100).toFixed(2), t.status, t.referenceId ?? ""].map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","));
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `meridian-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const filtersActive = q || chips.length || category || account || type || preset !== "all" || min || max;

  return (
    <div>
      <PageHeader
        title="Transactions"
        subtitle="Every rupee across bank accounts, UPI and cards — in one ledger."
        actions={
          <button className="btn" onClick={exportCsv} disabled={!rows.length}>
            <Download className="size-3.5" /> Export CSV
          </button>
        }
      />

      <Card className="mb-4 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='Search or ask — "Swiggy above ₹500 this month", "travel last 90 days", "refunds"'
            className="input h-11 pl-10 pr-10 text-[14px]"
            aria-label="Search transactions in plain language"
          />
          {input && (
            <button onClick={() => setInput("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-3 hover:text-ink" aria-label="Clear search">
              <X className="size-4" />
            </button>
          )}
        </div>
        {head && head.understood.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-ink-3">Understood:</span>
            {head.understood.map((u) => (
              <span key={u} className="rounded-md border border-accent/25 bg-accent-soft px-2 py-0.5 text-accent-bright">
                {u}
              </span>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-1.5" role="group" aria-label="Payment method">
          <button className="chip" data-active={chips.length === 0} onClick={() => setChips([])}>
            All
          </button>
          {METHOD_CHIPS.map((c) => (
            <button key={c.id} className="chip" data-active={chips.includes(c.id)} aria-pressed={chips.includes(c.id)} onClick={() => setChips((cs) => (cs.includes(c.id) ? cs.filter((x) => x !== c.id) : [...cs, c.id]))}>
              {c.label}
            </button>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-7">
          <select className="input" value={preset} onChange={(e) => setPreset(e.target.value)} aria-label="Date range">
            <option value="all">All time</option>
            <option value="month">This month</option>
            <option value="last">Last month</option>
            <option value="90d">Last 90 days</option>
            <option value="12m">Last 12 months</option>
            <option value="custom">Custom range…</option>
          </select>
          {preset === "custom" && (
            <>
              <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
              <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
            </>
          )}
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
            <option value="">All categories</option>
            {categories?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select className="input" value={account} onChange={(e) => setAccount(e.target.value)} aria-label="Account">
            <option value="">All accounts</option>
            {accounts?.groups
              .flatMap((g) => g.accounts)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
          </select>
          <select className="input" value={type} onChange={(e) => setType(e.target.value)} aria-label="Transaction type">
            <option value="">All types</option>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {t.charAt(0) + t.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
          <input className="input num" inputMode="decimal" placeholder="Min ₹" value={min} onChange={(e) => setMin(e.target.value.replace(/[^\d.]/g, ""))} aria-label="Minimum amount" />
          <input className="input num" inputMode="decimal" placeholder="Max ₹" value={max} onChange={(e) => setMax(e.target.value.replace(/[^\d.]/g, ""))} aria-label="Maximum amount" />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 py-4">
          <dl className="flex flex-wrap items-end gap-x-10 gap-y-3">
            <div aria-live="polite">
              <dt className="eyebrow">Transactions</dt>
              <dd className="type-value mt-1.5">{total.toLocaleString("en-IN")}</dd>
            </div>
            {head && (
              <>
                <div>
                  <dt className="eyebrow">Money out</dt>
                  <dd className="type-value mt-1.5">{formatINR(head.totals.debit)}</dd>
                </div>
                <div>
                  <dt className="eyebrow">Money in</dt>
                  <dd className="type-value mt-1.5 text-pos">{formatINR(head.totals.credit)}</dd>
                </div>
              </>
            )}
          </dl>
          {filtersActive ? (
            <button className="text-xs font-medium text-ink-2 hover:text-ink" onClick={clearAll}>
              Clear filters
            </button>
          ) : null}
        </div>
        <div className="hidden grid-cols-[32px_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_120px] gap-4 border-b border-line px-4 py-2.5 text-[10.5px] font-medium uppercase tracking-[0.12em] text-ink-3 md:grid">
          <span />
          <span>Merchant</span>
          <span>Category</span>
          <span>Method · Date</span>
          <span className="text-right">Amount</span>
        </div>

        {error ? (
          <div className="p-4">
            <ErrorState message={error.message} onRetry={() => mutate()} />
          </div>
        ) : !data ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 10 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState title="No transactions match" body="Try a broader date range or remove a filter." actions={<button className="btn" onClick={clearAll}>Clear filters</button>} />
        ) : (
          <div ref={scroller} data-lenis-prevent className="h-[calc(100dvh-400px)] min-h-[420px] overflow-y-auto" role="list" aria-label="Transactions">
            <div style={{ height: v.getTotalSize(), position: "relative" }}>
              {items.map((vi) => {
                const t = rows[vi.index];
                return (
                  <div key={vi.key} data-index={vi.index} ref={v.measureElement} role="listitem" style={{ position: "absolute", top: 0, left: 0, width: "100%", transform: `translateY(${vi.start}px)` }}>
                    <ExpandableRow
                      t={t}
                      categories={categories ?? []}
                      open={open === t.id}
                      highlight={t.id === focusId}
                      onToggle={() => setOpen((o) => (o === t.id ? null : t.id))}
                      onUpdated={onUpdated}
                    />
                  </div>
                );
              })}
            </div>
            {rows.length < total && <div className="p-4 text-center text-xs text-ink-3">Loading more…</div>}
          </div>
        )}
      </Card>
    </div>
  );
}

export function TransactionsView() {
  return (
    <Suspense>
      <TransactionsInner />
    </Suspense>
  );
}
