"use client";
import { useState } from "react";
import { useSWRConfig } from "swr";
import { send } from "@/lib/api";
import { Modal } from "@/components/ui/Modal";

const CATEGORIES = [
  ["REAL_ESTATE", "Real estate"],
  ["GOLD", "Gold"],
  ["CASH_BANK", "Cash"],
  ["VEHICLE", "Vehicle"],
  ["FIXED_DEPOSIT", "Fixed deposit"],
  ["RETIREMENT", "Retirement (EPF/PPF/NPS)"],
  ["BOND", "Bonds"],
  ["CRYPTO", "Crypto"],
  ["OTHER", "Collectibles & other"],
] as const;

export function AddAssetDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { mutate } = useSWRConfig();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await send("/api/v1/assets", "POST", {
        name: f.get("name"),
        category: f.get("category"),
        institution: f.get("institution") || undefined,
        purchaseValue: Number(f.get("purchaseValue")),
        currentValue: Number(f.get("currentValue")),
        acquiredAt: f.get("acquiredAt"),
        notes: f.get("notes") || undefined,
      });
      await mutate(() => true);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Add a manual asset">
      <form onSubmit={submit} className="space-y-4 px-5 py-5">
        <Field label="Name">
          <input name="name" required maxLength={80} className="input" placeholder="e.g. Plot in Mysuru" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type">
            <select name="category" className="input" defaultValue="REAL_ESTATE">
              {CATEGORIES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Held with (optional)">
            <input name="institution" maxLength={80} className="input" placeholder="e.g. Self" />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Purchase value (₹)">
            <input name="purchaseValue" type="number" min={0} step="1" required className="input num" placeholder="500000" />
          </Field>
          <Field label="Current value (₹)">
            <input name="currentValue" type="number" min={0} step="1" required className="input num" placeholder="620000" />
          </Field>
        </div>
        <Field label="Acquired on">
          <input name="acquiredAt" type="date" max={today} defaultValue={today} required className="input" />
        </Field>
        <Field label="Notes (optional)">
          <input name="notes" maxLength={300} className="input" placeholder="How you estimated the value" />
        </Field>
        {error && <p role="alert" className="t-error-msg text-sm text-neg">{error}</p>}
        <p className="text-[11px] text-ink-3">Manual values are shown exactly as entered, with the date you last updated them.</p>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={busy}>
            {busy ? "Adding…" : "Add asset"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs text-ink-2">{label}</span>
      {children}
    </label>
  );
}
