"use client";
import { ArrowUp, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { send } from "@/lib/api";
import { cn } from "@/lib/cn";
import { Modal } from "@/components/ui/Modal";

interface Answer {
  kind: "calculation" | "refusal" | "unknown";
  answer: string;
  figures: { label: string; value: string }[];
  citations: { label: string; detail: string; href?: string }[];
  assumptions: string[];
  label: "FACTUAL" | "EDUCATIONAL" | "OUT_OF_SCOPE";
}

const SUGGESTIONS = [
  "How much did I spend on food this month?",
  "What is my current asset allocation?",
  "Which investments contributed most to my gains?",
  "How much did my net worth change this year?",
  "Show me my largest expenses this month",
  "How much do I owe in total?",
];

export function AssistantPanel({ open, onClose, initialQuestion }: { open: boolean; onClose: () => void; initialQuestion?: string }) {
  const [thread, setThread] = useState<{ q: string; a?: Answer; error?: string }[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const asked = useRef<string | undefined>(undefined);

  const ask = async (q: string) => {
    if (!q.trim() || busy) return;
    setInput("");
    setBusy(true);
    setThread((t) => [...t, { q }]);
    try {
      const a = await send<Answer>("/api/v1/assistant", "POST", { question: q });
      setThread((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, a } : x)));
    } catch (e) {
      setThread((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, error: (e as Error).message } : x)));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (open && initialQuestion && asked.current !== initialQuestion) {
      asked.current = initialQuestion;
      void ask(initialQuestion);
    }
    if (!open) asked.current = undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialQuestion]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [thread]);

  return (
    <Modal open={open} onClose={onClose} title="Ask about your finances" side="right">
      <div ref={scroller} className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
        {thread.length === 0 && (
          <div>
            <p className="text-sm text-ink-2">Answers are calculated from your own data, with sources. I don&apos;t give investment advice.</p>
            <div className="mt-4 flex flex-col gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => ask(s)} className="rounded-md border border-line px-3 py-2 text-left text-[13px] text-ink-2 transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-ink">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        <AnimatePresence initial={false}>
          {thread.map((m, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-3">
              <div className="ml-auto w-fit max-w-[85%] rounded-lg bg-surface-3 px-3 py-2 text-[13px]">{m.q}</div>
              {!m.a && !m.error && (
                <div className="space-y-2">
                  <div className="skeleton h-3 w-4/5" />
                  <div className="skeleton h-3 w-3/5" />
                </div>
              )}
              {m.error && <p className="text-sm text-neg">{m.error}</p>}
              {m.a && <AnswerCard a={m.a} onNavigate={onClose} />}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(input);
        }}
        className="border-t border-line p-4"
      >
        <div className="flex items-center gap-2 rounded-lg border border-line-strong bg-canvas pl-3 pr-1.5 focus-within:border-accent">
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about spending, net worth, holdings…" className="h-10 flex-1 bg-transparent text-[13px] outline-none placeholder:text-ink-3" maxLength={300} aria-label="Question" />
          <button disabled={busy || !input.trim()} className="btn btn-primary size-7 justify-center p-0" aria-label="Send">
            <ArrowUp className="size-4" />
          </button>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-[10.5px] text-ink-3">
          <ShieldCheck className="size-3" aria-hidden /> Computed from your data only. Not investment advice. Questions aren&apos;t stored.
        </p>
      </form>
    </Modal>
  );
}

function AnswerCard({ a, onNavigate }: { a: Answer; onNavigate: () => void }) {
  return (
    <div className={cn("rounded-lg border p-4", a.kind === "refusal" ? "border-warn/25 bg-warn-soft" : "border-line bg-surface-2")}>
      <div className="mb-2 flex items-center gap-2">
        <span className={cn("rounded px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider", a.label === "FACTUAL" ? "bg-accent-soft text-accent-bright" : "bg-warn-soft text-warn")}>
          {a.label === "FACTUAL" ? "Calculated from your data" : a.label === "OUT_OF_SCOPE" ? "Outside scope" : "Educational"}
        </span>
      </div>
      <p className="text-[13.5px] leading-relaxed text-ink">{a.answer}</p>
      {a.figures.length > 0 && (
        <dl className="mt-3 divide-y divide-line rounded-md border border-line bg-surface">
          {a.figures.map((f) => (
            <div key={f.label} className="flex items-center justify-between gap-3 px-3 py-2 text-[12.5px]">
              <dt className="truncate text-ink-2">{f.label}</dt>
              <dd className="num shrink-0 text-ink">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {a.citations.length > 0 && (
        <div className="mt-3">
          <div className="eyebrow mb-1">Sources</div>
          <ul className="space-y-0.5">
            {a.citations.map((c, i) => (
              <li key={i} className="text-xs text-ink-3">
                {c.href ? (
                  <Link href={c.href} onClick={onNavigate} className="text-ink-2 underline decoration-line-strong underline-offset-2 hover:text-ink">
                    {c.label}
                  </Link>
                ) : (
                  <span className="text-ink-2">{c.label}</span>
                )}{" "}
                · {c.detail}
              </li>
            ))}
          </ul>
        </div>
      )}
      {a.assumptions.length > 0 && (
        <div className="mt-3">
          <div className="eyebrow mb-1">Assumptions</div>
          <ul className="list-disc space-y-0.5 pl-4 text-xs text-ink-3">
            {a.assumptions.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
