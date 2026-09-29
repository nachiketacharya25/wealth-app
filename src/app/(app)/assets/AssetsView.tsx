"use client";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useSWRConfig } from "swr";
import { AllocationBar } from "@/components/charts/AllocationBar";
import { Sparkline } from "@/components/charts/Sparkline";
import { Field } from "@/components/forms/AddAssetDialog";
import { useShell } from "@/components/shell/ShellContext";
import { Modal } from "@/components/ui/Modal";
import { Card, Delta, EmptyState, ErrorState, Metric, Notice, PageHeader, Segmented, Skeleton } from "@/components/ui/primitives";
import { ALLOCATION_CLASSES, CLASS_SLOT } from "@/lib/allocation";
import { send, useApi } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate, formatINR, formatINRCompact, formatPct, relativeTime } from "@/lib/format";
import { SERIES } from "@/lib/palette";

interface Row {
  id: string;
  name: string;
  category: string;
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

export function AssetsView() {
  const shell = useShell();
  const { mutate: mutateAll } = useSWRConfig();
  const { data, error, mutate } = useApi<{ rows: Row[]; totals: { value: number; connected: number; manual: number } }>("/api/v1/assets");
  const [filter, setFilter] = useState<"ALL" | "CONNECTED" | "MANUAL">("ALL");
  const [activeClass, setActiveClass] = useState<string | null>(null);
  const [editing, setEditing] = useState<Row | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Row | null>(null);

  const classes = useMemo(() => {
    const total = data?.totals.value ?? 0;
    return ALLOCATION_CLASSES.map((c, slot) => {
      const value = data?.rows.filter((r) => r.allocationClass === c.id).reduce((s, r) => s + r.value, 0) ?? 0;
      return { id: c.id, label: c.label, slot, value, weight: total ? value / total : 0 };
    });
  }, [data]);

  const header = (
    <PageHeader
      title="Assets"
      subtitle="Everything you own — connected automatically or tracked manually."
      actions={
        <button className="btn btn-primary" onClick={shell.openAddAsset}>
          <Plus className="size-3.5" /> Add asset
        </button>
      }
    />
  );
  if (error)
    return (
      <div>
        {header}
        <ErrorState message={error.message} onRetry={() => mutate()} />
      </div>
    );
  if (!data)
    return (
      <div>
        {header}
        <Skeleton className="h-[600px] w-full" />
      </div>
    );

  const rows = data.rows.filter((r) => filter === "ALL" || r.source === filter);

  const remove = async (r: Row) => {
    await send(`/api/v1/assets/${r.id}`, "DELETE");
    setConfirmDelete(null);
    await mutateAll(() => true);
  };

  return (
    <div>
      {header}

      <Card className="mb-5 p-5">
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          <Metric label="Total assets" value={<span className="num">{formatINR(data.totals.value)}</span>} />
          <Metric label="Connected" value={<span className="num">{formatINRCompact(data.totals.connected)}</span>} hint="Synced via authorized providers" />
          <Metric label="Manual" value={<span className="num">{formatINRCompact(data.totals.manual)}</span>} hint="Valued by you" />
          <Metric label="Tracked items" value={<span className="num">{data.rows.length}</span>} />
        </div>
        <div className="mt-6">
          <AllocationBar items={classes} active={activeClass} onHover={setActiveClass} />
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5" onMouseLeave={() => setActiveClass(null)}>
            {classes
              .filter((c) => c.value > 0)
              .map((c) => (
                <button key={c.id} onMouseEnter={() => setActiveClass(c.id)} onFocus={() => setActiveClass(c.id)} className={cn("flex items-center gap-1.5 text-xs transition-opacity", activeClass && activeClass !== c.id && "opacity-40")}>
                  <span className="size-2 rounded-[2px]" style={{ background: SERIES[c.slot] }} aria-hidden />
                  <span className="text-ink-2">{c.label}</span>
                  <span className="num text-ink-3">{formatPct(c.weight, { dp: 1 })}</span>
                </button>
              ))}
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3">
          <Segmented
            label="Source"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "ALL", label: "All" },
              { value: "CONNECTED", label: "Connected" },
              { value: "MANUAL", label: "Manual" },
            ]}
          />
        </div>
        {rows.length === 0 ? (
          <EmptyState title="Your financial command center starts here." body="Connect an account or add your first asset to begin tracking your wealth." actions={<button className="btn btn-primary" onClick={shell.openAddAsset}><Plus className="size-3.5" /> Add asset</button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-[13px]">
              <thead className="border-y border-line text-[11px] uppercase tracking-wider text-ink-3">
                <tr>
                  <th scope="col" className="py-2.5 pl-5 pr-3 text-left font-medium">Asset</th>
                  <th scope="col" className="px-3 text-left font-medium">Source</th>
                  <th scope="col" className="px-3 text-right font-medium">Current value</th>
                  <th scope="col" className="px-3 text-right font-medium">Purchase value</th>
                  <th scope="col" className="px-3 text-right font-medium">Gain / loss</th>
                  <th scope="col" className="px-3 text-right font-medium">Allocation</th>
                  <th scope="col" className="px-3 text-right font-medium">12 months</th>
                  <th scope="col" className="px-3 text-right font-medium">Updated</th>
                  <th scope="col" className="pr-5"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    onMouseEnter={() => setActiveClass(r.allocationClass)}
                    onMouseLeave={() => setActiveClass(null)}
                    className={cn("group border-b border-line transition-colors last:border-0 hover:bg-surface-2/60", activeClass && activeClass !== r.allocationClass && "opacity-50")}
                  >
                    <td className="max-w-[300px] py-3 pl-5 pr-3">
                      <div className="flex items-center gap-2.5">
                        <span className="h-7 w-1 shrink-0 rounded-full" style={{ background: SERIES[CLASS_SLOT[r.allocationClass] ?? 6] }} aria-hidden />
                        <div className="min-w-0">
                          <div className="truncate text-ink" title={r.notes}>{r.name}</div>
                          <div className="truncate text-[11.5px] text-ink-3">
                            {r.categoryLabel} · {r.institution}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3">
                      <span className={cn("rounded px-1.5 py-0.5 text-[10.5px] font-medium", r.source === "CONNECTED" ? "bg-surface-3 text-ink-2" : "border border-line-strong text-ink-3")} title={r.sourceName}>
                        {r.source === "CONNECTED" ? "Connected" : "Manual"}
                      </span>
                    </td>
                    <td className="num px-3 text-right text-ink">{formatINR(r.value)}</td>
                    <td className="num px-3 text-right text-ink-2">{r.purchaseValue === null ? "—" : formatINR(r.purchaseValue)}</td>
                    <td className="px-3 text-right">{r.gain === null ? <span className="text-ink-3">—</span> : <Delta value={r.gain} pct={r.gainPct ?? undefined} className="justify-end" compact />}</td>
                    <td className="num px-3 text-right text-ink-2">{formatPct(r.allocation, { dp: 1 })}</td>
                    <td className="px-3 text-right"><Sparkline values={r.history} className="ml-auto" /></td>
                    <td className="px-3 text-right text-xs text-ink-3" title={formatDate(r.lastUpdatedAt)}>{relativeTime(r.lastUpdatedAt)}</td>
                    <td className="pr-5 text-right">
                      {r.editable && (
                        <span className="inline-flex gap-1 opacity-60 transition-opacity group-hover:opacity-100">
                          <button className="btn btn-ghost size-7 justify-center p-0" onClick={() => setEditing(r)} aria-label={`Update value of ${r.name}`}>
                            <Pencil className="size-3.5" />
                          </button>
                          <button className="btn btn-ghost size-7 justify-center p-0" onClick={() => setConfirmDelete(r)} aria-label={`Delete ${r.name}`}>
                            <Trash2 className="size-3.5" />
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Notice className="mt-4">
        Connected values come from authorized providers and update on sync. Manual values are shown as you entered them; history between updates is interpolated linearly.
      </Notice>

      <RevalueDialog row={editing} onClose={() => setEditing(null)} onSaved={() => mutateAll(() => true)} />
      <Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Delete asset">
        <div className="px-5 py-5 text-sm text-ink-2">
          Remove <span className="text-ink">{confirmDelete?.name}</span> and its value history from Meridian? This can&apos;t be undone.
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn" onClick={() => setConfirmDelete(null)}>Cancel</button>
            <button className="btn btn-danger" onClick={() => confirmDelete && remove(confirmDelete)}>Delete</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function RevalueDialog({ row, onClose, onSaved }: { row: Row | null; onClose: () => void; onSaved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Modal open={!!row} onClose={onClose} title={`Update value · ${row?.name ?? ""}`}>
      <form
        className="space-y-4 px-5 py-5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!row) return;
          setBusy(true);
          setErr(null);
          try {
            await send(`/api/v1/assets/${row.id}`, "PATCH", { currentValue: Number(new FormData(e.currentTarget).get("value")) });
            onSaved();
            onClose();
          } catch (e2) {
            setErr((e2 as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Current value (₹)">
          <input name="value" type="number" min={0} step="1" required defaultValue={row ? Math.round(row.value / 100) : ""} className="input num" />
        </Field>
        <p className="text-xs text-ink-3">Recorded as today&apos;s valuation. Earlier valuations are kept for history.</p>
        {err && <p role="alert" className="t-error-msg text-sm text-neg">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save value"}</button>
        </div>
      </form>
    </Modal>
  );
}
