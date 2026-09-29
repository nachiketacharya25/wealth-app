"use client";
import { Plus } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import { DebtTimelineChart, preloadCharts } from "@/components/charts/lazy";
import { Legend } from "@/components/charts/Legend";
import { Field } from "@/components/forms/AddAssetDialog";
import { MetalCard } from "@/components/ui/MetalCard";
import { Modal } from "@/components/ui/Modal";
import { Tilt } from "@/components/ui/Tilt";
import { Card, CardHeader, ErrorState, Metric, Notice, PageHeader, Skeleton, StatusDot } from "@/components/ui/primitives";
import { send, useApi } from "@/lib/api";
import { formatDate, formatDateShort, formatINR, formatINRCompact, formatPct } from "@/lib/format";
import { CHART, SERIES } from "@/lib/palette";

interface Loan {
  id: string;
  name: string;
  typeLabel: string;
  institution: string;
  source: string;
  sourceName: string;
  principal: number;
  outstanding: number;
  repaidPct: number;
  rate: number;
  monthly: number;
  remainingMonths: number;
  interestRemaining: number;
  nextPayment: { date: string; amount: number; principal: number; interest: number } | null;
  payoffDate: string | null;
}
interface CardDebt {
  id: string;
  name: string;
  institution: string;
  maskedNumber?: string;
  outstanding: number;
  limit: number;
  utilization: number;
  nextPayment: { date: string; amount: number; minimumDue: number };
  status: string;
}
interface Payload {
  loans: Loan[];
  cards: CardDebt[];
  totals: { debt: number; monthly: number; debtToAsset: number; weightedRate: number; interestRemaining: number };
  timeline: { series: { id: string; label: string }[]; points: { t: string; values: Record<string, number> }[] };
}

function ProgressBar({ pct, className, style }: { pct: number; className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (!ref.current) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      gsap.fromTo(ref.current, { width: "0%" }, { width: `${pct}%`, duration: reduce ? 0 : 0.8, ease: "power2.out" });
    },
    { scope: ref, dependencies: [pct] },
  );
  return (
    <div className="h-1.5 rounded-full bg-surface-3">
      <div ref={ref} className={className ?? "h-full rounded-full bg-ink-2"} style={style} />
    </div>
  );
}

function tenure(months: number) {
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y && `${y} yr`, m && `${m} mo`].filter(Boolean).join(" ") || "—";
}

function Inner() {
  const { data, error, mutate } = useApi<Payload>("/api/v1/liabilities");
  const params = useSearchParams();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  useEffect(() => {
    if (params.get("add")) {
      setAdding(true);
      router.replace("/liabilities", { scroll: false });
    }
  }, [params, router]);

  useEffect(() => preloadCharts("debtTimeline"), []);

  // The add action appears with the data, because its dialog lives in the loaded view.
  const header = (ready: boolean) => (
    <PageHeader
      title="Liabilities"
      subtitle="What you owe, what it costs, and when it ends."
      actions={
        ready && (
          <button className="btn btn-primary" onClick={() => setAdding(true)}>
            <Plus className="size-3.5" /> Add liability
          </button>
        )
      }
    />
  );
  if (error)
    return (
      <div>
        {header(false)}
        <ErrorState message={error.message} onRetry={() => mutate()} />
      </div>
    );
  if (!data)
    return (
      <div>
        {header(false)}
        <Skeleton className="h-[600px] w-full" />
      </div>
    );

  const colors = Object.fromEntries(data.timeline.series.map((s, i) => [s.id, SERIES[i]]));

  return (
    <div>
      {header(true)}

      <Card className="mb-5 grid grid-cols-2 gap-6 p-5 md:grid-cols-3 xl:grid-cols-5">
        <Metric size="lg" label="Total debt" value={<span className="num">{formatINR(data.totals.debt)}</span>} />
        <Metric label="Monthly EMIs" value={<span className="num">{formatINR(data.totals.monthly)}</span>} />
        <Metric label="Debt-to-asset" value={<span className="num">{formatPct(data.totals.debtToAsset, { dp: 1 })}</span>} hint="Total debt ÷ total assets" />
        <Metric label="Weighted rate" value={<span className="num">{formatPct(data.totals.weightedRate, { dp: 2 })}</span>} hint="By outstanding, loans only" />
        <Metric label="Future interest" value={<span className="num">{formatINRCompact(data.totals.interestRemaining)}</span>} hint="If paid as scheduled" />
      </Card>

      {data.timeline.series.length > 0 && (
        <Card className="mb-5">
          <CardHeader title="Debt timeline" subtitle="Projected outstanding if EMIs are paid as scheduled" action={<Legend items={data.timeline.series.map((s) => ({ label: s.label, color: colors[s.id] }))} />} />
          <div className="h-[240px] px-3 pb-3 pt-3">
            <DebtTimelineChart points={data.timeline.points} series={data.timeline.series} colors={colors} />
          </div>
        </Card>
      )}

      <h2 className="type-section mb-4">Loans</h2>
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {data.loans.map((l) => (
          <Tilt key={l.id} max={4}><Card className="card-hover h-full p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="type-card-title">{l.institution} {l.name.toLowerCase()}</div>
                <div className="type-card-sub mt-0.5">{l.typeLabel} · {l.source === "MANUAL" ? "Manual" : l.sourceName}</div>
              </div>
              <div className="text-right">
                <div className="type-kpi text-[22px]">{formatINR(l.outstanding)}</div>
                <div className="type-meta mt-1">of {formatINRCompact(l.principal)}</div>
              </div>
            </div>
            <div className="mt-4">
              <div className="mb-1 flex justify-between text-[11px] text-ink-3">
                <span>{formatPct(l.repaidPct, { dp: 0 })} repaid</span>
                {l.payoffDate && <span>Ends {formatDate(l.payoffDate)}</span>}
              </div>
              <ProgressBar pct={l.repaidPct * 100} />

            </div>
            <dl className="mt-4 grid grid-cols-3 gap-3 text-[12.5px]">
              <div>
                <dt className="eyebrow">Rate</dt>
                <dd className="num mt-1 font-semibold text-ink">{formatPct(l.rate, { dp: 2 })}</dd>
              </div>
              <div>
                <dt className="eyebrow">{l.monthly ? "EMI" : "Due"}</dt>
                <dd className="num mt-1 font-semibold text-ink">{formatINR(l.monthly || l.outstanding)}</dd>
              </div>
              <div>
                <dt className="eyebrow">Remaining</dt>
                <dd className="mt-1 font-semibold text-ink">{l.monthly ? tenure(l.remainingMonths) : "—"}</dd>
              </div>
            </dl>
            {l.nextPayment && (
              <div className="mt-4 rounded-md border border-line bg-canvas px-3 py-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-ink-3">Next payment · {formatDateShort(l.nextPayment.date)}</span>
                  <span className="num font-semibold text-ink">{formatINR(l.nextPayment.amount)}</span>
                </div>
                {l.nextPayment.interest > 0 && (
                  <div className="mt-1 text-[11px] text-ink-3">
                    {formatINR(l.nextPayment.principal)} principal · {formatINR(l.nextPayment.interest)} interest
                  </div>
                )}
              </div>
            )}
          </Card></Tilt>
        ))}
      </div>

      <h2 className="type-section mb-4">Credit cards</h2>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {data.cards.map((c, i) => (
          <Card key={c.id} className="card-hover grid gap-5 p-5 sm:grid-cols-[minmax(0,300px)_1fr]">
            <MetalCard name={c.name} holder="Aarav Mehta" masked={c.maskedNumber} finish={/gold/i.test(c.name) ? "gold" : i % 2 ? "graphite" : "gold"} network={/amazon/i.test(c.name) ? "VISA" : "Mastercard"} />
            <div className="flex flex-col justify-between">
              <div>
                <div className="type-card-title flex items-center gap-2">
                  <StatusDot status={c.status} /> {c.name}
                </div>
                <div className="type-card-sub mt-0.5">{c.institution} · ••{c.maskedNumber?.slice(-4)}</div>
                <div className="type-kpi-lg mt-4">{formatINR(c.outstanding)}</div>
                <div className="eyebrow mt-1.5">Outstanding</div>
              </div>
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-[11px] text-ink-3">
                  <span>{formatPct(c.utilization, { dp: 0 })} of {formatINRCompact(c.limit)}</span>
                  <span>{formatINRCompact(Math.max(0, c.limit - c.outstanding))} available</span>
                </div>
                <ProgressBar
                  pct={Math.min(100, c.utilization * 100)}
                  className="h-full rounded-full"
                  style={{ background: c.utilization >= 0.3 ? "#e0b050" : "linear-gradient(90deg,#8c6a2f,#f0d9a4)" }}
                />
                <div className="mt-3 rounded-md border border-line bg-canvas/60 px-3 py-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-ink-3">Due {formatDateShort(c.nextPayment.date)}</span>
                    <span className="num font-semibold text-ink">{formatINR(c.nextPayment.amount)}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-ink-3">Minimum due (est.) {formatINR(c.nextPayment.minimumDue)}</div>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Notice className="mt-6">
        Loan balances are computed from the standard reducing-balance EMI schedule using the rate and tenure on record; lender statements may differ slightly due to rounding, prepayments or rate resets. Meridian does not make borrowing or repayment recommendations.
      </Notice>

      <AddLiabilityDialog open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

function AddLiabilityDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [type, setType] = useState("PERSONAL_LOAN");
  const fixed = type === "BNPL" || type === "OTHER";
  const today = new Date().toISOString().slice(0, 10);
  return (
    <Modal open={open} onClose={onClose} title="Add a liability">
      <form
        className="space-y-4 px-5 py-5"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setBusy(true);
          setErr(null);
          try {
            await send("/api/v1/liabilities", "POST", {
              name: f.get("name"),
              type,
              institution: f.get("institution"),
              principal: Number(f.get("principal")),
              interestRatePct: fixed ? 0 : Number(f.get("rate")),
              tenureMonths: fixed ? 1 : Number(f.get("tenure")),
              startDate: f.get("startDate"),
              emiDay: fixed ? 1 : Number(f.get("emiDay") || 5),
            });
            await mutate(() => true);
            onClose();
          } catch (e2) {
            setErr((e2 as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Name">
            <input name="name" required maxLength={80} className="input" placeholder="e.g. Personal loan" />
          </Field>
          <Field label="Type">
            <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="PERSONAL_LOAN">Personal loan</option>
              <option value="EDUCATION_LOAN">Education loan</option>
              <option value="HOME_LOAN">Home loan</option>
              <option value="VEHICLE_LOAN">Vehicle loan</option>
              <option value="BNPL">Pay later (BNPL)</option>
              <option value="OTHER">Other debt</option>
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Lender">
            <input name="institution" required maxLength={80} className="input" placeholder="e.g. Axis Bank" />
          </Field>
          <Field label={fixed ? "Amount owed (₹)" : "Loan amount (₹)"}>
            <input name="principal" type="number" min={1} required className="input num" />
          </Field>
        </div>
        {!fixed && (
          <div className="grid grid-cols-3 gap-3">
            <Field label="Rate (% p.a.)">
              <input name="rate" type="number" step="0.01" min={0} max={60} required className="input num" defaultValue="10.5" />
            </Field>
            <Field label="Tenure (months)">
              <input name="tenure" type="number" min={1} max={480} required className="input num" defaultValue="36" />
            </Field>
            <Field label="EMI day">
              <input name="emiDay" type="number" min={1} max={28} className="input num" defaultValue="5" />
            </Field>
          </div>
        )}
        <Field label={fixed ? "Since" : "Disbursed on"}>
          <input name="startDate" type="date" max={today} defaultValue={today} required className="input" />
        </Field>
        {err && <p role="alert" className="t-error-msg text-sm text-neg">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? "Adding…" : "Add liability"}</button>
        </div>
      </form>
    </Modal>
  );
}

export function LiabilitiesView() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}
