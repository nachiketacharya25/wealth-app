"use client";
import { AlertTriangle, Link2, RefreshCw, ShieldCheck, Unplug } from "lucide-react";
import { useState } from "react";
import { useSWRConfig } from "swr";
import { Modal } from "@/components/ui/Modal";
import { Tilt } from "@/components/ui/Tilt";
import { Card, ErrorState, Notice, PageHeader, Skeleton, SourceBadge, StatusDot } from "@/components/ui/primitives";
import { send, useApi } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate, formatINR, relativeTime } from "@/lib/format";

interface AccountView {
  id: string;
  name: string;
  institution: string;
  type: string;
  group: string;
  maskedNumber?: string;
  value: number;
  creditLimit?: number;
  status: "CONNECTED" | "SYNCING" | "ERROR" | "DISCONNECTED" | "MANUAL";
  lastSyncedAt: string;
  source?: { name: string; mode: string };
  consent?: { id: string; status: string; expiresAt: string; purpose: string; providerName: string };
  lastJob?: { status: string; error?: string; finishedAt?: string; recordsFetched?: number };
}
interface Payload {
  groups: { id: string; label: string; accounts: AccountView[] }[];
  loans: { id: string; name: string; institution: string; value: number; emi: number; source?: { name: string; mode: string }; lastSyncedAt: string }[];
  other: { id: string; name: string; institution: string; value: number; source?: { name: string; mode: string }; lastSyncedAt: string; manual: boolean }[];
  syncing: boolean;
}

const STATUS_LABEL: Record<string, string> = { CONNECTED: "Connected", SYNCING: "Syncing…", ERROR: "Needs attention", DISCONNECTED: "Disconnected", MANUAL: "Manual" };
const TYPE_LABEL: Record<string, string> = { SAVINGS: "Savings account", CURRENT: "Current account", CREDIT_CARD: "Credit card", BROKERAGE: "Demat & trading", MUTUAL_FUND: "Mutual fund folios" };

export function AccountsView() {
  const { mutate: mutateAll } = useSWRConfig();
  const { data, error, mutate } = useApi<Payload>("/api/v1/accounts", { refreshInterval: (d) => (d?.syncing ? 1200 : 30_000) });
  const [connectOpen, setConnectOpen] = useState(false);
  const [disconnect, setDisconnect] = useState<AccountView | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const subtitle = "Banks, cards, brokers and funds you've connected";
  if (error)
    return (
      <div>
        <PageHeader title="Accounts" subtitle={subtitle} />
        <ErrorState message={error.message} onRetry={() => mutate()} />
      </div>
    );
  if (!data)
    return (
      <div>
        <PageHeader title="Accounts" subtitle={subtitle} />
        <Skeleton className="h-[600px] w-full" />
      </div>
    );

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    try {
      await fn();
    } finally {
      setBusy(null);
      await mutate();
    }
  };

  const all = data.groups.flatMap((g) => g.accounts);
  const connected = all.filter((a) => a.status === "CONNECTED" || a.status === "SYNCING").length;

  return (
    <div>
      <PageHeader
        title="Accounts"
        subtitle={`${connected} of ${all.length} connected accounts syncing normally`}
        actions={
          <>
            <button className="btn" disabled={data.syncing || busy === "all"} onClick={() => run("all", () => send("/api/v1/accounts/sync", "POST"))}>
              <RefreshCw className={cn("size-3.5", (data.syncing || busy === "all") && "animate-spin-slow")} /> Sync all
            </button>
            <button className="btn btn-primary" onClick={() => setConnectOpen(true)}>
              <Link2 className="size-3.5" /> Connect account
            </button>
          </>
        }
      />

      <div className="space-y-8">
        {data.groups.map((g) => (
          <section key={g.id} aria-labelledby={`g-${g.id}`}>
            <h2 id={`g-${g.id}`} className="type-section mb-4">{g.label}</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {g.accounts.map((a) => (
                <Tilt key={a.id} max={4}><AccountCard
                  a={a}
                  busy={busy === a.id}
                  onSync={() => run(a.id, () => send(`/api/v1/accounts/${a.id}/sync`, "POST"))}
                  onRenew={() => a.consent && run(a.id, () => send(`/api/v1/consents/${a.consent!.id}/renew`, "POST"))}
                  onDisconnect={() => setDisconnect(a)}
                /></Tilt>
              ))}
            </div>
          </section>
        ))}

        <section aria-labelledby="g-loans">
          <h2 id="g-loans" className="type-section mb-4">Loans</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.loans.map((l) => (
              <Card key={l.id} className="card-hover p-5">
                <div className="flex items-start justify-between gap-3">
                  <Institution name={l.institution} />
                  <div className="min-w-0 flex-1">
                    <div className="type-card-title truncate">{l.name}</div>
                    <div className="type-card-sub mt-0.5">EMI {formatINR(l.emi)}</div>
                  </div>
                  <div className="type-value text-right">{formatINR(l.value)}</div>
                </div>
                <div className="mt-4 flex items-center justify-between text-[11px] text-ink-3">
                  {l.source && <SourceBadge name={l.source.name} mode={l.source.mode} />}
                  <span>Updated {relativeTime(l.lastSyncedAt)}</span>
                </div>
              </Card>
            ))}
          </div>
        </section>

        <section aria-labelledby="g-other">
          <h2 id="g-other" className="type-section mb-4">Other holdings</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {data.other.map((o) => (
              <Card key={o.id} className="card-hover p-4">
                <div className="truncate text-[13.5px] font-semibold tracking-tight text-ink">{o.name}</div>
                <div className="type-card-sub truncate">{o.institution}</div>
                <div className="type-value mt-3">{formatINR(o.value)}</div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-ink-3">
                  <span className="flex items-center gap-1.5"><StatusDot status={o.manual ? "MANUAL" : "CONNECTED"} /> {o.manual ? "Manual" : "Connected"}</span>
                  <span>{relativeTime(o.lastSyncedAt)}</span>
                </div>
              </Card>
            ))}
          </div>
        </section>
      </div>

      <Notice className="mt-8">
        Meridian connects only through consent-based, read-only data sharing. We never ask for or store bank passwords, UPI PINs, card CVVs, OTPs or broker passwords. Disconnecting stops future syncs; to erase data already imported, use Settings → Your data.
      </Notice>

      <ConnectDialog open={connectOpen} onClose={() => setConnectOpen(false)} />
      <Modal open={!!disconnect} onClose={() => setDisconnect(null)} title={`Disconnect ${disconnect?.name ?? ""}`}>
        <div className="px-5 py-5 text-sm text-ink-2">
          <p>Meridian will stop syncing this account and, if no other account uses it, revoke the data-sharing consent with the provider.</p>
          <p className="mt-2">Existing history stays in your workspace until you delete it.</p>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn" onClick={() => setDisconnect(null)}>Cancel</button>
            <button
              className="btn btn-danger"
              onClick={async () => {
                const a = disconnect!;
                setDisconnect(null);
                await run(a.id, () => send(`/api/v1/accounts/${a.id}`, "DELETE"));
                await mutateAll(() => true);
              }}
            >
              <Unplug className="size-3.5" /> Disconnect
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function Institution({ name }: { name: string }) {
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-line-strong bg-surface-2 text-[11px] font-semibold tracking-wide text-ink-2">{initials}</span>;
}

function AccountCard({ a, busy, onSync, onRenew, onDisconnect }: { a: AccountView; busy: boolean; onSync: () => void; onRenew: () => void; onDisconnect: () => void }) {
  const syncing = a.status === "SYNCING" || busy;
  const needsConsent = a.consent && (a.consent.status === "EXPIRED" || a.consent.status === "REVOKED");
  return (
    <Card className={cn("card-hover relative h-full overflow-hidden p-5", a.status === "ERROR" && "border-neg/25")}>
      {syncing && (
        <div className="fade-in absolute inset-x-0 top-0 h-[2px] overflow-hidden">
          <div className="sync-sweep h-full w-1/3 bg-accent" />
        </div>
      )}
      <div className="flex items-start gap-3">
        <Institution name={a.institution} />
        <div className="min-w-0 flex-1">
          <div className="type-card-title truncate">{a.name}</div>
          <div className="type-card-sub mt-0.5">
            {TYPE_LABEL[a.type] ?? a.type}
            {a.maskedNumber && <span className="font-mono"> · {a.maskedNumber}</span>}
          </div>
        </div>
        <div className="text-right">
          <div className="type-value text-[18px]">{formatINR(a.value)}</div>
          <div className="eyebrow mt-1">{a.group === "CREDIT_CARD" ? "outstanding" : a.group === "INVESTMENT" ? "current value" : "balance"}</div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs">
        <span className="flex items-center gap-2">
          <StatusDot status={syncing ? "SYNCING" : a.status} />
          <span key={syncing ? "SYNCING" : a.status} className={cn("fade-in-up", a.status === "ERROR" ? "text-neg" : "text-ink-2")}>
            {STATUS_LABEL[syncing ? "SYNCING" : a.status]}
          </span>
        </span>
        <span className="text-ink-3" title={formatDate(a.lastSyncedAt)}>
          Last sync {relativeTime(a.lastSyncedAt)}
        </span>
      </div>

      {a.lastJob?.status === "FAILED" && !syncing && (
        <p className="mt-3 flex items-start gap-2 rounded-md bg-neg-soft px-3 py-2 text-xs text-ink-2">
          <AlertTriangle className="mt-px size-3.5 shrink-0 text-neg" aria-hidden />
          {a.lastJob.error}
        </p>
      )}
      {a.lastJob?.status === "SUCCEEDED" && !syncing && a.lastJob.recordsFetched !== undefined && (
        <p className="mt-3 text-[11px] text-ink-3">Last sync fetched {a.lastJob.recordsFetched} new record{a.lastJob.recordsFetched === 1 ? "" : "s"}.</p>
      )}

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
        <div className="min-w-0">
          {a.source && <SourceBadge name={a.source.name} mode={a.source.mode} />}
          {a.consent && (
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-3">
              <ShieldCheck className="size-3" aria-hidden />
              Consent {a.consent.status.toLowerCase()}
              {a.consent.status === "ACTIVE" && ` · until ${formatDate(a.consent.expiresAt)}`}
            </div>
          )}
        </div>
        <div className="flex shrink-0 gap-1">
          {needsConsent ? (
            <button className="btn h-7 px-2.5 text-xs" onClick={onRenew} disabled={busy}>
              Renew consent
            </button>
          ) : (
            a.status !== "DISCONNECTED" && (
              <button className="btn btn-ghost h-7 px-2.5 text-xs" onClick={onSync} disabled={syncing} aria-label={`Sync ${a.name}`}>
                <RefreshCw className={cn("size-3", syncing && "animate-spin-slow")} /> Sync
              </button>
            )
          )}
          {a.status !== "DISCONNECTED" && (
            <button className="btn btn-ghost size-7 justify-center p-0" onClick={onDisconnect} aria-label={`Disconnect ${a.name}`} title="Disconnect">
              <Unplug className="size-3.5" />
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}

function ConnectDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const options = [
    { title: "Bank accounts & deposits", body: "Via an RBI-licensed Account Aggregator. You approve exactly what is shared, for how long, in the AA app." },
    { title: "Credit cards", body: "Card statements through consented data sharing or statement upload." },
    { title: "Stocks & ETFs", body: "Read-only holdings from your broker's authorized API. No trading permissions are requested." },
    { title: "Mutual funds", body: "Consolidated account statement (CAS) from the registrars." },
  ];
  return (
    <Modal open={open} onClose={onClose} title="Connect an account">
      <div className="space-y-3 px-5 py-5">
        <p className="rounded-md border border-warn/25 bg-warn-soft px-3 py-2 text-xs text-ink-2">
          This demo build has no live provider agreements, so new connections can&apos;t be made. The flows below show how connections will work.
        </p>
        {options.map((o) => (
          <div key={o.title} className="rounded-lg border border-line p-3.5">
            <div className="text-[13.5px] font-semibold text-ink">{o.title}</div>
            <p className="mt-1 text-xs leading-relaxed text-ink-3">{o.body}</p>
          </div>
        ))}
        <p className="flex items-center gap-2 text-[11px] text-ink-3">
          <ShieldCheck className="size-3.5" /> Meridian never asks for passwords, PINs, CVVs or OTPs.
        </p>
      </div>
    </Modal>
  );
}
