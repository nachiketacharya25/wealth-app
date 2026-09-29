"use client";
import { Banknote, CreditCard, Landmark, Repeat, Smartphone, TrendingUp } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { send } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate, formatDateShort, formatINR, formatTime } from "@/lib/format";

export interface TxView {
  id: string;
  accountId: string;
  postedAt: string;
  amount: number;
  direction: "DEBIT" | "CREDIT";
  type: string;
  method: string;
  merchant: string;
  categoryId: string;
  categoryName: string;
  referenceId?: string;
  notes?: string;
  status: string;
  accountName: string;
  accountMask?: string;
  institution: string;
  sourceName: string;
  recurringKey?: string;
}

export const METHOD_META: Record<string, { label: string; icon: typeof Smartphone }> = {
  UPI: { label: "UPI", icon: Smartphone },
  CREDIT_CARD: { label: "Credit card", icon: CreditCard },
  DEBIT_CARD: { label: "Debit card", icon: CreditCard },
  BANK_TRANSFER: { label: "Bank transfer", icon: Landmark },
  CASH: { label: "Cash", icon: Banknote },
  INVESTMENT: { label: "Investment", icon: TrendingUp },
  AUTO_DEBIT: { label: "Auto-debit", icon: Repeat },
};

const TYPE_LABEL: Record<string, string> = {
  INCOME: "Income", EXPENSE: "Expense", TRANSFER: "Transfer", INVESTMENT: "Investment", WITHDRAWAL: "Withdrawal",
  REFUND: "Refund", EMI: "EMI", INTEREST: "Interest", DIVIDEND: "Dividend",
};

export function Amount({ t, className }: { t: Pick<TxView, "amount" | "direction" | "status">; className?: string }) {
  const credit = t.direction === "CREDIT";
  return (
    <span className={cn("num whitespace-nowrap", credit ? "text-pos" : "text-ink", t.status === "FAILED" && "text-ink-3 line-through", className)}>
      {credit ? "+" : "−"}
      {formatINR(t.amount)}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  if (status === "POSTED") return null;
  return (
    <span
      className={cn(
        "rounded px-1.5 py-px text-[10px] font-medium uppercase tracking-wide",
        status === "PENDING" && "bg-warn-soft text-warn",
        status === "FAILED" && "bg-neg-soft text-neg",
        status === "REVERSED" && "bg-surface-3 text-ink-2",
      )}
    >
      {status.toLowerCase()}
    </span>
  );
}

export function MerchantAvatar({ name, method }: { name: string; method: string }) {
  const Icon = METHOD_META[method]?.icon ?? Landmark;
  return (
    <span className="relative grid size-8 shrink-0 place-items-center rounded-full border border-line bg-surface-2 text-[12px] font-semibold text-ink-2">
      {name.replace(/[^A-Za-z0-9]/g, "").charAt(0).toUpperCase() || "•"}
      <span className="absolute -bottom-0.5 -right-0.5 grid size-3.5 place-items-center rounded-full border border-surface bg-surface-3">
        <Icon className="size-2 text-ink-2" aria-hidden />
      </span>
    </span>
  );
}

/** Compact row for dashboard lists. */
export function TransactionRowCompact({ t }: { t: TxView }) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <MerchantAvatar name={t.merchant} method={t.method} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 truncate text-[13px] text-ink">
          <span className="truncate">{t.merchant}</span>
          <StatusBadge status={t.status} />
        </div>
        <div className="truncate text-[11.5px] text-ink-3">
          {t.categoryName} · {METHOD_META[t.method]?.label ?? t.method} · {formatDateShort(t.postedAt)}, {formatTime(t.postedAt)}
        </div>
      </div>
      <Amount t={t} className="text-[13px]" />
    </div>
  );
}

export function TransactionDetails({ t, categories, onUpdated }: { t: TxView; categories: { id: string; name: string }[]; onUpdated: (t: TxView) => void }) {
  const [saving, setSaving] = useState(false);
  const [notes, setNotes] = useState(t.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const update = async (patch: { categoryId?: string; notes?: string }) => {
    setSaving(true);
    setError(null);
    try {
      onUpdated(await send<TxView>(`/api/v1/transactions/${t.id}`, "PATCH", patch));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const rows: [string, React.ReactNode][] = [
    ["Date & time", `${formatDate(t.postedAt)}, ${formatTime(t.postedAt)} IST`],
    ["Type", TYPE_LABEL[t.type] ?? t.type],
    ["Payment method", METHOD_META[t.method]?.label ?? t.method],
    ["Account", `${t.accountName}${t.accountMask ? ` ••${t.accountMask}` : ""}`],
    ["Reference ID", t.referenceId ? <span className="font-mono text-[11.5px]">{t.referenceId}</span> : "—"],
    ["Status", t.status.charAt(0) + t.status.slice(1).toLowerCase()],
    ["Source", t.sourceName],
  ];
  return (
    <div className="grid gap-6 px-4 pb-4 pt-1 md:grid-cols-[1fr_280px] md:pl-[60px]">
      <dl className="grid grid-cols-[120px_1fr] gap-y-1.5 text-[12.5px]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-ink-3">{k}</dt>
            <dd className="text-ink-2">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-[11px] text-ink-3">Category</span>
          <select className="input h-8" value={t.categoryId} disabled={saving} onChange={(e) => update({ categoryId: e.target.value })}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] text-ink-3">Notes</span>
          <input
            className="input h-8"
            value={notes}
            maxLength={500}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => notes !== (t.notes ?? "") && update({ notes })}
            placeholder="Add a note"
          />
        </label>
        {error && <p className="text-xs text-neg">{error}</p>}
        {saving && <p className="text-xs text-ink-3">Saving…</p>}
      </div>
    </div>
  );
}

export function ExpandableRow({ t, categories, open, onToggle, onUpdated, style, highlight }: { t: TxView; categories: { id: string; name: string }[]; open: boolean; onToggle: () => void; onUpdated: (t: TxView) => void; style?: React.CSSProperties; highlight?: boolean }) {
  return (
    <div style={style} className={cn("border-b border-line", open && "bg-surface-2/60", highlight && "bg-accent-soft")}>
      <button onClick={onToggle} aria-expanded={open} className="grid w-full grid-cols-[32px_1fr_auto] items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-2 md:grid-cols-[32px_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_120px] md:gap-4">
        <MerchantAvatar name={t.merchant} method={t.method} />
        <span className="min-w-0">
          <span className="flex items-center gap-2 truncate text-[13px] text-ink">
            <span className="truncate">{t.merchant}</span>
            <StatusBadge status={t.status} />
            {t.recurringKey && <Repeat className="size-3 shrink-0 text-ink-3" aria-label="Recurring" />}
          </span>
          <span className="block truncate text-[11.5px] text-ink-3 md:hidden">
            {t.categoryName} · {formatDateShort(t.postedAt)}
          </span>
          <span className="hidden truncate text-[11.5px] text-ink-3 md:block">{t.notes ?? (TYPE_LABEL[t.type] ?? t.type)}</span>
        </span>
        <span className="hidden truncate text-[12.5px] text-ink-2 md:block">{t.categoryName}</span>
        <span className="hidden truncate text-[12px] text-ink-3 md:block">
          {METHOD_META[t.method]?.label ?? t.method} · {t.institution}
          <span className="block text-[11px]">{formatDateShort(t.postedAt)}, {formatTime(t.postedAt)}</span>
        </span>
        <Amount t={t} className="text-right text-[13px]" />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }} className="overflow-hidden">
            <TransactionDetails t={t} categories={categories} onUpdated={onUpdated} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
