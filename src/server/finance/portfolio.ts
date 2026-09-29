/** Portfolio math over normalized holdings. Amounts in paise. */

export interface PositionInput {
  symbol: string;
  quantity: number;
  avgCost: number; // per unit, paise
  price: number; // per unit, paise
  prevClose: number; // per unit, paise
  sector: string;
  assetClass: string;
}

export interface Position extends PositionInput {
  invested: number;
  value: number;
  pnl: number;
  pnlPct: number;
  dayChange: number;
  dayChangePct: number;
  weight: number;
}

export function positions(inputs: PositionInput[]): Position[] {
  const withValues = inputs.map((p) => {
    const invested = Math.round(p.quantity * p.avgCost);
    const value = Math.round(p.quantity * p.price);
    const dayChange = Math.round(p.quantity * (p.price - p.prevClose));
    return {
      ...p,
      invested,
      value,
      pnl: value - invested,
      pnlPct: invested ? (value - invested) / invested : 0,
      dayChange,
      dayChangePct: p.prevClose ? (p.price - p.prevClose) / p.prevClose : 0,
      weight: 0,
    };
  });
  const total = withValues.reduce((s, p) => s + p.value, 0);
  for (const p of withValues) p.weight = total ? p.value / total : 0;
  return withValues;
}

export function groupWeights<T extends { value: number }>(items: T[], key: (t: T) => string) {
  const total = items.reduce((s, i) => s + i.value, 0);
  const map = new Map<string, number>();
  for (const i of items) map.set(key(i), (map.get(key(i)) ?? 0) + i.value);
  return [...map.entries()]
    .map(([name, value]) => ({ name, value, weight: total ? value / total : 0 }))
    .sort((a, b) => b.value - a.value);
}

/**
 * Concentration metrics. HHI = Σ w² (0–1). Effective N = 1/HHI — "the portfolio
 * behaves like N equally-weighted positions". Purely descriptive.
 */
export function concentration(weights: number[]) {
  const hhi = weights.reduce((s, w) => s + w * w, 0);
  const sorted = [...weights].sort((a, b) => b - a);
  return {
    hhi,
    effectiveN: hhi ? 1 / hhi : 0,
    top1: sorted[0] ?? 0,
    top5: sorted.slice(0, 5).reduce((s, w) => s + w, 0),
  };
}
