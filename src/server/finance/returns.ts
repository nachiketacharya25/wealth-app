/**
 * Return calculations. Pure functions — no I/O, no framework imports.
 * Methodology is surfaced verbatim to users on the Methodology page.
 */

export interface CashFlow {
  /** YYYY-MM-DD */
  date: string;
  /** Negative = money invested, positive = money received / current value. */
  amount: number;
}

const DAY_MS = 86_400_000;

function yearsFrom(t0: number, d: string): number {
  return (Date.parse(d + "T00:00:00Z") - t0) / DAY_MS / 365;
}

/**
 * XIRR: the annualized rate r such that Σ cf_i / (1+r)^(t_i) = 0, t in years from the first flow.
 * Newton–Raphson with a bisection fallback. Returns null when undefined
 * (no sign change, or fewer than two flows).
 */
export function xirr(flows: CashFlow[]): number | null {
  if (flows.length < 2) return null;
  const sorted = [...flows].sort((a, b) => a.date.localeCompare(b.date));
  const hasNeg = sorted.some((f) => f.amount < 0);
  const hasPos = sorted.some((f) => f.amount > 0);
  if (!hasNeg || !hasPos) return null;

  const t0 = Date.parse(sorted[0].date + "T00:00:00Z");
  const ts = sorted.map((f) => yearsFrom(t0, f.date));
  const npv = (r: number) => sorted.reduce((s, f, i) => s + f.amount / Math.pow(1 + r, ts[i]), 0);
  const dnpv = (r: number) => sorted.reduce((s, f, i) => s - (ts[i] * f.amount) / Math.pow(1 + r, ts[i] + 1), 0);

  let r = 0.1;
  for (let i = 0; i < 100; i++) {
    const v = npv(r);
    const d = dnpv(r);
    if (!isFinite(v) || !isFinite(d) || d === 0) break;
    const next = r - v / d;
    if (next <= -0.9999 || !isFinite(next)) break;
    if (Math.abs(next - r) < 1e-10) return next;
    r = next;
  }

  // Bisection fallback on [-0.9999, 100]
  let lo = -0.9999;
  let hi = 100;
  let flo = npv(lo);
  const fhi = npv(hi);
  if (flo * fhi > 0) return null;
  for (let i = 0; i < 300; i++) {
    const mid = (lo + hi) / 2;
    const fm = npv(mid);
    if (Math.abs(fm) < 1e-7) return mid;
    if (flo * fm < 0) hi = mid;
    else {
      lo = mid;
      flo = fm;
    }
  }
  return (lo + hi) / 2;
}

/** CAGR = (end / start)^(1/years) − 1. Null for non-positive inputs or < ~1 month. */
export function cagr(start: number, end: number, years: number): number | null {
  if (start <= 0 || end <= 0 || years < 1 / 12) return null;
  return Math.pow(end / start, 1 / years) - 1;
}

export function pctChange(from: number, to: number): number {
  if (from === 0) return 0;
  return (to - from) / Math.abs(from);
}
