"use client";
import { CheckCircle2, Download, Lock, Plus, RotateCcw, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSWRConfig } from "swr";
import { Modal } from "@/components/ui/Modal";
import { Card, CardHeader, ErrorState, Notice, PageHeader, Skeleton } from "@/components/ui/primitives";
import { send, useApi } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate, formatTime, relativeTime } from "@/lib/format";
import { useSlidingPill } from "@/lib/use-sliding-pill";

const TABS = [
  { id: "consents", label: "Consents" },
  { id: "data", label: "Your data" },
  { id: "categories", label: "Categories" },
  { id: "compliance", label: "Features & compliance" },
  { id: "audit", label: "Audit log" },
  { id: "profile", label: "Profile & security" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export function SettingsView() {
  const [tab, setTab] = useState<Tab>("consents");
  const { barRef, pillRef } = useSlidingPill<HTMLDivElement, HTMLSpanElement>(tab);
  return (
    <div>
      <PageHeader title="Settings" subtitle="Control what Meridian can access, what it stores, and what it does." />
      <div ref={barRef} role="tablist" aria-label="Settings sections" className="relative mb-5 flex gap-1 overflow-x-auto border-b border-line">
        <span ref={pillRef} aria-hidden className="t-tabs-pill bottom-0 h-0.5 rounded-full bg-accent" />
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            data-active={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn("relative whitespace-nowrap px-3 pb-2.5 pt-1 text-[13px] transition-colors", tab === t.id ? "text-ink" : "text-ink-3 hover:text-ink-2")}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        {tab === "consents" && <Consents />}
        {tab === "data" && <DataRights />}
        {tab === "categories" && <Categories />}
        {tab === "compliance" && <Compliance />}
        {tab === "audit" && <Audit />}
        {tab === "profile" && <Profile />}
      </div>
    </div>
  );
}

interface Consent {
  id: string;
  providerName: string;
  purpose: string;
  dataTypes: string[];
  status: string;
  grantedAt: string;
  expiresAt: string;
  revokedAt?: string;
  fetchFrequency: string;
  artefactRef: string;
  accounts: { id: string; name: string; maskedNumber?: string }[];
}

function Consents() {
  const { mutate: mutateAll } = useSWRConfig();
  const { data, error, mutate } = useApi<Consent[]>("/api/v1/consents");
  const [confirm, setConfirm] = useState<Consent | null>(null);
  if (error) return <ErrorState message={error.message} />;
  if (!data) return <Skeleton className="h-80 w-full" />;
  const act = async (url: string) => {
    await send(url, "POST");
    await mutate();
    await mutateAll(() => true);
  };
  return (
    <div className="space-y-4">
      <Notice>Each consent records who can share which data with Meridian, for what purpose and until when. Revoking stops all future data sharing immediately.</Notice>
      {data.map((c) => (
        <Card key={c.id} className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-medium">{c.providerName}</span>
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
                    c.status === "ACTIVE" && "bg-pos-soft text-pos",
                    c.status === "EXPIRED" && "bg-warn-soft text-warn",
                    c.status === "REVOKED" && "bg-neg-soft text-neg",
                  )}
                >
                  {c.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-ink-3">Purpose: {c.purpose}</p>
            </div>
            <div className="flex gap-2">
              {c.status === "ACTIVE" ? (
                <button className="btn btn-danger h-8" onClick={() => setConfirm(c)}>
                  Revoke
                </button>
              ) : (
                <button className="btn h-8" onClick={() => act(`/api/v1/consents/${c.id}/renew`)}>
                  <RotateCcw className="size-3.5" /> Renew
                </button>
              )}
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-2 text-[12.5px] md:grid-cols-2">
            <Row k="Data shared" v={c.dataTypes.join(", ")} />
            <Row k="Accounts" v={c.accounts.map((a) => `${a.name}${a.maskedNumber ? ` (${a.maskedNumber})` : ""}`).join(", ") || "—"} />
            <Row k="Granted" v={`${formatDate(c.grantedAt)}, ${formatTime(c.grantedAt)}`} />
            <Row k={c.status === "REVOKED" ? "Revoked" : "Valid until"} v={formatDate(c.revokedAt ?? c.expiresAt)} />
            <Row k="Fetch frequency" v={c.fetchFrequency} />
            <Row k="Consent reference" v={<span className="font-mono text-[11.5px]">{c.artefactRef}</span>} />
          </dl>
        </Card>
      ))}
      <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Revoke consent">
        <div className="px-5 py-5 text-sm text-ink-2">
          Revoke <span className="text-ink">{confirm?.providerName}</span>? Accounts covered by this consent ({confirm?.accounts.map((a) => a.name).join(", ")}) will stop syncing. You can renew it at any time.
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn" onClick={() => setConfirm(null)}>Cancel</button>
            <button
              className="btn btn-danger"
              onClick={async () => {
                const c = confirm!;
                setConfirm(null);
                await act(`/api/v1/consents/${c.id}/revoke`);
              }}
            >
              Revoke consent
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="w-32 shrink-0 text-ink-3">{k}</dt>
      <dd className="min-w-0 text-ink-2">{v}</dd>
    </div>
  );
}

function DataRights() {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const [scope, setScope] = useState<"MANUAL_ASSETS" | "TRANSACTIONS" | "ALL">("MANUAL_ASSETS");
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const labels = { MANUAL_ASSETS: "Manually added assets", TRANSACTIONS: "All transactions", ALL: "Everything (accounts, transactions, holdings, assets, liabilities)" };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Card className="p-5">
        <div className="flex items-center gap-2 text-[14px] font-medium">
          <Download className="size-4 text-ink-3" /> Download your data
        </div>
        <p className="mt-2 text-sm text-ink-2">A complete, machine-readable JSON export of everything Meridian holds about you: accounts, transactions, holdings, assets, liabilities, consents and the audit trail.</p>
        <a href="/api/v1/privacy/export" className="btn mt-4">
          Export JSON
        </a>
      </Card>
      <Card className="p-5">
        <div className="flex items-center gap-2 text-[14px] font-medium">
          <Trash2 className="size-4 text-ink-3" /> Delete your data
        </div>
        <p className="mt-2 text-sm text-ink-2">Erase data from Meridian. Consent records and the audit log are kept as proof of consent and withdrawal, as required.</p>
        <fieldset className="mt-4 space-y-2">
          <legend className="sr-only">What to delete</legend>
          {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
            <label key={k} className="flex items-center gap-2 text-[13px] text-ink-2">
              <input type="radio" name="scope" checked={scope === k} onChange={() => setScope(k)} className="accent-[#d4af6a]" />
              {labels[k]}
            </label>
          ))}
        </fieldset>
        <button className="btn btn-danger mt-4" onClick={() => setOpen(true)}>
          Delete…
        </button>
        {done && <p className="mt-3 flex items-center gap-1.5 text-xs text-pos"><CheckCircle2 className="size-3.5" /> {done}</p>}
      </Card>
      <Card className="p-5 lg:col-span-2">
        <div className="flex items-center gap-2 text-[14px] font-medium">
          <RotateCcw className="size-4 text-ink-3" /> Reset demo workspace
        </div>
        <p className="mt-2 text-sm text-ink-2">Regenerate the synthetic demo dataset. Useful after testing deletion or adding manual entries.</p>
        <button className="btn mt-4" onClick={() => setResetOpen(true)}>
          Reset demo data
        </button>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Confirm deletion">
        <div className="px-5 py-5 text-sm text-ink-2">
          <p>
            This permanently deletes: <span className="text-ink">{labels[scope]}</span>. It can&apos;t be undone.
          </p>
          <label className="mt-4 block">
            <span className="mb-1.5 block text-xs">Type DELETE to confirm</span>
            <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </label>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn" onClick={() => setOpen(false)}>Cancel</button>
            <button
              className="btn btn-danger"
              disabled={typed !== "DELETE"}
              onClick={async () => {
                await send("/api/v1/privacy/delete", "POST", { scope, confirm: "DELETE" });
                setOpen(false);
                setTyped("");
                setDone("Deletion completed and recorded in the audit log.");
                await mutate(() => true);
                if (scope === "ALL") router.push("/");
              }}
            >
              Delete permanently
            </button>
          </div>
        </div>
      </Modal>
      <Modal open={resetOpen} onClose={() => setResetOpen(false)} title="Reset demo workspace">
        <div className="px-5 py-5 text-sm text-ink-2">
          All demo data, including anything you added, will be replaced with a freshly generated dataset.
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn" onClick={() => setResetOpen(false)}>Cancel</button>
            <button
              className="btn btn-primary"
              onClick={async () => {
                await send("/api/v1/demo/reset", "POST");
                setResetOpen(false);
                await mutate(() => true);
                router.push("/");
              }}
            >
              Reset
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function Categories() {
  const { data, mutate } = useApi<{ id: string; name: string; kind: string; userId: string | null }[]>("/api/v1/categories");
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  if (!data) return <Skeleton className="h-60 w-full" />;
  return (
    <Card className="p-5">
      <CardHeader className="px-0 pt-0" title="Spending categories" subtitle="System categories plus your own. Reassign any transaction from its detail view." />
      <form
        className="mt-4 flex max-w-md gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setErr(null);
          try {
            await send("/api/v1/categories", "POST", { name, kind: "EXPENSE" });
            setName("");
            await mutate();
          } catch (e2) {
            setErr((e2 as Error).message);
          }
        }}
      >
        <input className="input" placeholder="New category, e.g. Pets" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
        <button className="btn btn-primary shrink-0"><Plus className="size-3.5" /> Add</button>
      </form>
      {err && <p role="alert" className="t-error-msg mt-2 text-xs text-neg">{err}</p>}
      <ul className="mt-5 flex flex-wrap gap-2">
        {data.map((c) => (
          <li key={c.id} className={cn("chip", c.userId && "border-accent/40 text-ink")}>
            {c.name}
            <span className="text-[10px] uppercase tracking-wide text-ink-3">{c.userId ? "custom" : c.kind.toLowerCase()}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Compliance() {
  const { data } = useApi<{ gates: { gate: string; enabled: boolean; configured: boolean; requires: string[] }[]; registrations: unknown[] }>("/api/v1/compliance");
  if (!data) return <Skeleton className="h-60 w-full" />;
  const desc: Record<string, string> = {
    TRACKING: "Aggregating and displaying your accounts, balances and transactions.",
    ANALYTICS: "Calculations over your own data: net worth, returns, spending analysis.",
    EDUCATION: "General, non-personalized financial information.",
    RESEARCH: "Research reports or recommendations on securities.",
    ADVISORY: "Personalized investment advice.",
    EXECUTION: "Placing orders or transactions on your behalf.",
    DISTRIBUTION: "Selling or distributing financial products.",
  };
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <CardHeader title="Feature gates" subtitle="Regulated features stay off until a matching, valid registration exists. Configuration alone can't turn them on." />
        <table className="mt-3 w-full text-[13px]">
          <tbody>
            {data.gates.map((g) => (
              <tr key={g.gate} className="border-t border-line">
                <td className="py-3 pl-5 pr-3 font-mono text-[12px] text-ink">{g.gate}</td>
                <td className="px-3 text-ink-2">{desc[g.gate]}</td>
                <td className="px-3 text-xs text-ink-3">{g.requires.length ? `Requires ${g.requires.join(", ").replaceAll("_", " ")}` : "No registration required"}</td>
                <td className="pr-5 text-right">
                  <span className={cn("inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-medium", g.enabled ? "bg-pos-soft text-pos" : "bg-surface-3 text-ink-3")}>
                    {g.enabled ? <ShieldCheck className="size-3" /> : <Lock className="size-3" />}
                    {g.enabled ? "Enabled" : "Off"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Notice>Regulatory details shown in the product come from a single reviewed configuration. See Legal &amp; disclosures for the full statement.</Notice>
    </div>
  );
}

function Audit() {
  const { data } = useApi<{ entries: { id: string; actor: string; action: string; target?: string; at: string; metadata?: Record<string, unknown>; hash: string }[]; integrity: { valid: boolean; brokenAt?: string }; retentionMonths: number }>("/api/v1/audit", { refreshInterval: 10_000 });
  if (!data) return <Skeleton className="h-80 w-full" />;
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Audit log"
        subtitle={`Security-relevant events on your account, retained ${data.retentionMonths} months`}
        action={
          data.integrity.valid ? (
            <span className="inline-flex items-center gap-1.5 rounded bg-pos-soft px-2 py-1 text-[11px] font-medium text-pos"><ShieldCheck className="size-3.5" /> Hash chain verified</span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded bg-neg-soft px-2 py-1 text-[11px] font-medium text-neg"><ShieldAlert className="size-3.5" /> Integrity check failed</span>
          )
        }
      />
      <ol data-lenis-prevent className="mt-3 max-h-[560px] overflow-y-auto">
        {data.entries.length === 0 && <li className="px-5 py-6 text-sm text-ink-3">No events yet.</li>}
        {data.entries.map((e) => (
          <li key={e.id} className="grid grid-cols-[110px_1fr_auto] items-center gap-4 border-t border-line px-5 py-2.5 text-[12.5px]">
            <span className="text-ink-3" title={e.at}>{relativeTime(e.at)}</span>
            <span className="min-w-0">
              <span className="font-mono text-[12px] text-ink">{e.action}</span>
              {e.target && <span className="ml-2 text-ink-3">{e.target}</span>}
              {e.metadata && <span className="ml-2 text-[11px] text-ink-3">{Object.entries(e.metadata).map(([k, v]) => `${k}=${v}`).join(" ")}</span>}
            </span>
            <span className="flex items-center gap-2 text-[11px] text-ink-3">
              <span className="rounded border border-line px-1.5">{e.actor}</span>
              <span className="hidden font-mono md:inline" title={e.hash}>{e.hash.slice(0, 10)}</span>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function Profile() {
  const { data } = useApi<{ name: string; email: string; city: string }>("/api/v1/me");
  if (!data) return <Skeleton className="h-60 w-full" />;
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Card className="p-5">
        <CardHeader className="px-0 pt-0" title="Profile" />
        <dl className="mt-4 space-y-2 text-[13px]">
          <Row k="Name" v={data.name} />
          <Row k="Email" v={data.email} />
          <Row k="City" v={data.city} />
        </dl>
      </Card>
      <Card className="p-5">
        <CardHeader className="px-0 pt-0" title="Security" />
        <ul className="mt-4 space-y-2 text-[13px] text-ink-2">
          <li>• Sessions expire after 30 minutes of inactivity and 8 hours at most.</li>
          <li>• Session cookies are httpOnly and never readable by page scripts.</li>
          <li>• Your stored data is encrypted at rest (AES-256-GCM).</li>
          <li>• Every sign-in, sync, consent change and deletion is recorded in the audit log.</li>
          <li>• Meridian never stores bank passwords, UPI PINs, card CVVs or OTPs.</li>
        </ul>
      </Card>
    </div>
  );
}
