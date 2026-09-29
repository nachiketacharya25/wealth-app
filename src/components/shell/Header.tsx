"use client";
import { Bell, LogOut, Menu, RefreshCw, Search, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSWRConfig } from "swr";
import { send, useApi } from "@/lib/api";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";
import { DemoBadge } from "@/components/ui/primitives";
import { Popover } from "@/components/ui/Popover";
import { useShell } from "./ShellContext";

interface AccountsPayload {
  groups: { accounts: { id: string; name: string; status: string; lastSyncedAt: string; lastJob?: { status: string; error?: string } }[] }[];
  syncing: boolean;
}

export function SyncStatus() {
  const { mutate } = useSWRConfig();
  const [pending, setPending] = useState(false);
  const { data, mutate: refresh } = useApi<AccountsPayload>("/api/v1/accounts", {
    refreshInterval: (d) => (d?.syncing || pending ? 1200 : 60_000),
  });
  const accounts = data?.groups.flatMap((g) => g.accounts) ?? [];
  const syncing = accounts.filter((a) => a.status === "SYNCING");
  const errors = accounts.filter((a) => a.status === "ERROR");
  const latest = accounts.map((a) => a.lastSyncedAt).sort().at(-1);
  const [wasSyncing, setWasSyncing] = useState(false);

  useEffect(() => {
    if (syncing.length) setWasSyncing(true);
    else if (wasSyncing) {
      setWasSyncing(false);
      setPending(false);
      void mutate(() => true); // refresh every figure once a sync lands
    }
  }, [syncing.length, wasSyncing, mutate]);

  const syncAll = async () => {
    setPending(true);
    try {
      await send("/api/v1/accounts/sync", "POST");
    } finally {
      void refresh();
    }
  };

  const busy = syncing.length > 0 || pending;
  return (
    <button
      onClick={syncAll}
      disabled={busy}
      className="btn btn-ghost h-8 gap-2 px-2.5 text-xs"
      aria-label={busy ? `Syncing ${syncing.length} accounts` : "Sync all accounts"}
      title={errors.length ? `${errors.length} account(s) need attention` : "Sync all accounts"}
    >
      <RefreshCw className={cn("size-3.5", busy && "animate-spin-slow text-accent")} aria-hidden />
      <span className="hidden md:inline">
        {busy ? `Syncing${syncing.length ? ` ${syncing.length}` : ""}…` : latest ? `Synced ${relativeTime(latest)}` : "Sync"}
      </span>
      {errors.length > 0 && !busy && <span className="size-1.5 rounded-full bg-neg" aria-hidden />}
    </button>
  );
}

interface Insight {
  id: string;
  tone: string;
  title: string;
  detail: string;
  href?: string;
  kind: string;
}

export function NotificationCenter() {
  const { data } = useApi<{ empty: boolean; insights?: Insight[] }>("/api/v1/overview");
  const items = data?.insights ?? [];
  const attention = items.filter((i) => i.tone === "attention").length;
  return (
    <Popover
      label="Notifications"
      className="w-[360px] max-w-[calc(100vw-24px)]"
      trigger={({ open, toggle, id }) => (
        <button onClick={toggle} aria-expanded={open} aria-controls={id} className="btn btn-ghost relative size-8 justify-center p-0" aria-label={`Notifications${attention ? `, ${attention} need attention` : ""}`}>
          <Bell className="size-4" />
          {attention > 0 && <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-accent" aria-hidden />}
        </button>
      )}
    >
      {(close) => (
        <div>
          <div className="border-b border-line px-4 py-3 text-[13px] font-medium">Notifications</div>
          <ul data-lenis-prevent className="max-h-[420px] overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-6 text-center text-sm text-ink-3">You&apos;re all caught up.</li>}
            {items.map((i) => (
              <li key={i.id} className="border-b border-line last:border-0">
                <Link href={i.href ?? "/"} onClick={close} className="block px-4 py-3 transition-colors hover:bg-surface-3">
                  <div className="flex items-start gap-2.5">
                    <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", i.tone === "attention" ? "bg-warn" : i.tone === "positive" ? "bg-pos" : "bg-ink-3")} aria-hidden />
                    <div>
                      <div className="text-[13px] text-ink">{i.title}</div>
                      <div className="mt-0.5 text-xs leading-relaxed text-ink-3">{i.detail}</div>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Popover>
  );
}

function ProfileMenu({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const initials = name.split(" ").map((p) => p[0]).join("").slice(0, 2);
  const logout = async () => {
    await send("/api/v1/auth/logout", "POST").catch(() => {});
    router.replace("/login");
  };
  return (
    <Popover
      label="Profile"
      className="w-60"
      trigger={({ open, toggle, id }) => (
        <button onClick={toggle} aria-expanded={open} aria-controls={id} aria-label="Profile menu" className="grid size-8 place-items-center rounded-full border border-line-strong bg-surface-2 text-[11px] font-semibold text-ink-2 transition-colors hover:text-ink">
          {initials}
        </button>
      )}
    >
      {(close) => (
        <div className="py-1.5 text-[13px]">
          <div className="px-4 py-2">
            <div className="font-medium">{name}</div>
            <div className="truncate text-xs text-ink-3">{email}</div>
          </div>
          <div className="my-1 border-t border-line" />
          <Link onClick={close} href="/settings" className="block px-4 py-2 text-ink-2 hover:bg-surface-3 hover:text-ink">Settings &amp; privacy</Link>
          <Link onClick={close} href="/legal" className="block px-4 py-2 text-ink-2 hover:bg-surface-3 hover:text-ink">Legal &amp; disclosures</Link>
          <div className="my-1 border-t border-line" />
          <button onClick={logout} className="flex w-full items-center gap-2 px-4 py-2 text-left text-ink-2 hover:bg-surface-3 hover:text-ink">
            <LogOut className="size-3.5" /> Sign out
          </button>
        </div>
      )}
    </Popover>
  );
}

export function MarketPill() {
  const { data } = useApi<{ market?: { state: string; mode: string } }>("/api/v1/overview");
  const state = data?.market?.state;
  if (!state) return null;
  return (
    <span className="hidden items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[11px] text-ink-3 lg:inline-flex" title="Simulated market clock (demo)">
      <span className={cn("size-1.5 rounded-full", state === "OPEN" ? "bg-pos animate-pulse-soft" : "bg-ink-3")} aria-hidden />
      NSE {state === "OPEN" ? "open" : state === "PRE_OPEN" ? "pre-open" : "closed"}
    </span>
  );
}

export function Header({ user, onMenu }: { user: { name: string; email: string }; onMenu: () => void }) {
  const shell = useShell();
  const [isMac, setIsMac] = useState(true);
  useEffect(() => setIsMac(/Mac|iPhone|iPad/.test(navigator.platform)), []);
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 bg-canvas/55 px-4 backdrop-blur-xl md:px-6">
      <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-accent/35 to-transparent" />
      <button className="btn btn-ghost size-8 justify-center p-0 lg:hidden" onClick={onMenu} aria-label="Open navigation">
        <Menu className="size-4" />
      </button>
      <button
        onClick={shell.openPalette}
        className="flex h-8 w-8 shrink-0 items-center justify-center gap-2 rounded-lg border border-line bg-surface text-left text-[13px] text-ink-3 transition-colors hover:border-line-strong hover:text-ink-2 sm:w-auto sm:min-w-0 sm:max-w-[420px] sm:flex-1 sm:justify-start sm:px-3"
        aria-label="Search and commands"
      >
        <Search className="size-3.5 shrink-0" aria-hidden />
        <span className="hidden truncate sm:inline">Search transactions, pages, actions…</span>
        <kbd className="ml-auto hidden rounded border border-line-strong px-1.5 py-px font-mono text-[10px] text-ink-3 sm:inline">{isMac ? "⌘" : "Ctrl"} K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-1.5">
        <span className="hidden sm:contents">
          <DemoBadge />
        </span>
        <MarketPill />
        <SyncStatus />
        <button onClick={() => shell.openAssistant()} className="btn btn-ghost h-8 gap-1.5 px-2.5 text-xs" aria-label="Ask about your finances">
          <Sparkles className="size-3.5 text-accent" aria-hidden />
          <span className="hidden md:inline">Ask</span>
        </button>
        <NotificationCenter />
        <ProfileMenu name={user.name} email={user.email} />
      </div>
    </header>
  );
}
