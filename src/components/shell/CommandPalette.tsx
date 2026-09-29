"use client";
import { Command } from "cmdk";
import { ArrowRight, Download, Plus, RefreshCw, Search, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSWRConfig } from "swr";
import { fetcher, send } from "@/lib/api";
import { formatDateShort, formatINR } from "@/lib/format";
import { NAV } from "./nav";

interface TxHit {
  id: string;
  merchant: string;
  amount: number;
  direction: string;
  postedAt: string;
  categoryName: string;
}

export function CommandPalette({ open, onClose, onAsk, onAddAsset }: { open: boolean; onClose: () => void; onAsk: (q: string) => void; onAddAsset: () => void }) {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<{ total: number; items: TxHit[]; understood: string[] } | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setHits(null);
    }
  }, [open]);

  // Debounced transaction search
  useEffect(() => {
    if (query.trim().length < 2) {
      setHits(null);
      return;
    }
    const ctrl = { cancelled: false };
    const t = setTimeout(async () => {
      try {
        const res = await fetcher<{ total: number; items: TxHit[]; understood: string[] }>(`/api/v1/transactions?limit=6&q=${encodeURIComponent(query)}`);
        if (!ctrl.cancelled) setHits(res);
      } catch {
        /* ignore */
      }
    }, 180);
    return () => {
      ctrl.cancelled = true;
      clearTimeout(t);
    };
  }, [query]);

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  const actions = [
    { id: "sync", label: "Sync all accounts", icon: RefreshCw, run: async () => { onClose(); await send("/api/v1/accounts/sync", "POST"); void mutate("/api/v1/accounts"); } },
    { id: "add-asset", label: "Add asset", icon: Plus, run: () => { onClose(); onAddAsset(); } },
    { id: "add-liability", label: "Add liability", icon: Plus, run: () => go("/liabilities?add=1") },
    { id: "export", label: "Export my data (JSON)", icon: Download, run: () => { onClose(); window.location.href = "/api/v1/privacy/export"; } },
  ];

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center p-4 pt-[14vh]">
          <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.985 }}
            transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
            className="card relative w-full max-w-[620px] overflow-hidden bg-surface shadow-2xl"
          >
            <Command label="Command menu" loop shouldFilter={true} onKeyDown={(e) => e.key === "Escape" && onClose()}>
              <div className="flex items-center gap-3 border-b border-line px-4">
                <Search className="size-4 shrink-0 text-ink-3" aria-hidden />
                <Command.Input
                  autoFocus
                  value={query}
                  onValueChange={setQuery}
                  placeholder='Try "Swiggy above ₹500 this month" or "open portfolio"'
                  className="h-12 w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-3"
                />
                <kbd className="rounded border border-line-strong px-1.5 py-px font-mono text-[10px] text-ink-3">esc</kbd>
              </div>
              <Command.List data-lenis-prevent className="max-h-[420px] overflow-y-auto p-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:text-[10.5px] [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-ink-3">
                {!hits?.items.length && query.trim().length <= 3 && <Command.Empty className="px-3 py-6 text-center text-sm text-ink-3">No matching commands.</Command.Empty>}

                {hits && hits.items.length > 0 && (
                  <Command.Group heading={`Transactions · ${hits.total} match${hits.total === 1 ? "" : "es"}`} forceMount>
                    {hits.items.map((t) => (
                      <Item key={t.id} value={`tx ${t.id} ${query}`} onSelect={() => go(`/transactions?q=${encodeURIComponent(query)}&focus=${t.id}`)} forceMount>
                        <span className="flex-1 truncate">{t.merchant}</span>
                        <span className="text-xs text-ink-3">{formatDateShort(t.postedAt)}</span>
                        <span className={`num w-24 text-right text-xs ${t.direction === "CREDIT" ? "text-pos" : "text-ink-2"}`}>
                          {t.direction === "CREDIT" ? "+" : "−"}{formatINR(t.amount).replace("₹", "₹")}
                        </span>
                      </Item>
                    ))}
                    <Item value={`all results ${query}`} onSelect={() => go(`/transactions?q=${encodeURIComponent(query)}`)} forceMount>
                      <ArrowRight className="size-3.5 text-ink-3" />
                      <span>See all {hits.total} transactions{hits.understood.length ? ` · ${hits.understood.join(" · ")}` : ""}</span>
                    </Item>
                  </Command.Group>
                )}

                {query.trim().length > 3 && (
                  <Command.Group heading="Assistant" forceMount>
                    <Item value={`ask ${query}`} onSelect={() => { onClose(); onAsk(query); }} forceMount>
                      <Sparkles className="size-3.5 text-accent" />
                      <span className="truncate">Ask: &ldquo;{query}&rdquo;</span>
                    </Item>
                  </Command.Group>
                )}

                <Command.Group heading="Navigate">
                  {NAV.map((n) => (
                    <Item key={n.href} value={`open ${n.label} page`} onSelect={() => go(n.href)}>
                      <n.icon className="size-3.5 text-ink-3" />
                      <span>Open {n.label.toLowerCase()}</span>
                    </Item>
                  ))}
                  <Item value="show net worth" onSelect={() => go("/")}><ArrowRight className="size-3.5 text-ink-3" /><span>Show net worth</span></Item>
                  <Item value="show liabilities debts loans" onSelect={() => go("/liabilities")}><ArrowRight className="size-3.5 text-ink-3" /><span>Show liabilities</span></Item>
                  <Item value="show investments portfolio holdings" onSelect={() => go("/investments")}><ArrowRight className="size-3.5 text-ink-3" /><span>Show investments</span></Item>
                  <Item value="legal disclosures privacy terms methodology" onSelect={() => go("/legal")}><ArrowRight className="size-3.5 text-ink-3" /><span>Legal, disclosures &amp; methodology</span></Item>
                </Command.Group>

                <Command.Group heading="Actions">
                  {actions.map((a) => (
                    <Item key={a.id} value={a.label} onSelect={a.run}>
                      <a.icon className="size-3.5 text-ink-3" />
                      <span>{a.label}</span>
                    </Item>
                  ))}
                </Command.Group>
              </Command.List>
            </Command>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function Item({ children, ...props }: React.ComponentProps<typeof Command.Item>) {
  return (
    <Command.Item
      {...props}
      className="flex h-9 cursor-pointer items-center gap-3 rounded-md px-2.5 text-[13px] text-ink-2 data-[selected=true]:bg-surface-3 data-[selected=true]:text-ink"
    >
      {children}
    </Command.Item>
  );
}
