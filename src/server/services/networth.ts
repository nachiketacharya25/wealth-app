import "server-only";
import { istDayKey } from "@/lib/dates";
import { ALLOCATION_CLASSES } from "@/server/domain/categories";
import { repo } from "@/server/repo/repository";
import { allocationOf, dailySnapshots, snapshotAt, type DailyPoint } from "./valuation";

export const RANGES = ["1D", "1W", "1M", "3M", "6M", "1Y", "5Y", "ALL"] as const;
export type Range = (typeof RANGES)[number];

export interface SeriesPoint {
  t: string;
  netWorth: number;
  assets: number;
  liabilities: number;
}

const L = 100 * 100_000; // ₹1 lakh in paise
const MILESTONES = [10, 25, 50, 75, 100, 125, 150, 175, 200, 250, 300, 400, 500].map((x) => x * L);

function label(v: number) {
  return v >= 100 * L ? `₹${(v / (100 * L)).toString()} Cr` : `₹${v / L} L`;
}

function point(p: DailyPoint, t: string): SeriesPoint {
  return { t, netWorth: p.netWorth, assets: p.assets, liabilities: p.liabilities };
}

export function currentSnapshot(userId: string, now = new Date()) {
  return snapshotAt(userId, now);
}

export function netWorthHistory(userId: string, range: Range, now = new Date()) {
  const live = snapshotAt(userId, now);
  const livePoint = point(live, now.toISOString());
  let points: SeriesPoint[];

  if (range === "1D" || range === "1W") {
    const stepMin = range === "1D" ? 15 : 120;
    const spanMin = range === "1D" ? 24 * 60 : 7 * 24 * 60;
    points = [];
    const end = Math.floor(now.getTime() / (stepMin * 60_000)) * stepMin * 60_000;
    for (let t = end - spanMin * 60_000; t < now.getTime(); t += stepMin * 60_000) {
      const at = new Date(t);
      points.push(point(snapshotAt(userId, at), at.toISOString()));
    }
    points.push(livePoint);
  } else {
    const daily = dailySnapshots(userId, now);
    const days = { "1M": 30, "3M": 91, "6M": 182, "1Y": 365, "5Y": 1826, ALL: Infinity }[range];
    const slice = days === Infinity ? daily : daily.slice(Math.max(0, daily.length - days));
    const stride = slice.length > 400 ? 7 : 1;
    points = slice
      .filter((_, i) => i % stride === 0 || i === slice.length - 1)
      .map((p) => point(p, `${p.day}T12:30:00.000Z`)); // mid-day IST, so the day never shifts in the UI
    points.push(livePoint);
  }

  const first = points[0];
  const change = livePoint.netWorth - first.netWorth;
  const nw = points.map((p) => p.netWorth);

  // Milestones: first time net worth crossed each threshold (from full daily history)
  const daily = dailySnapshots(userId, now);
  const milestones: { t: string; label: string; value: number }[] = [];
  for (const m of MILESTONES) {
    const idx = daily.findIndex((p, i) => p.netWorth >= m && (i === 0 || daily[i - 1].netWorth < m));
    if (idx > 0 && `${daily[idx].day}T12:30:00.000Z` >= first.t) {
      milestones.push({ t: `${daily[idx].day}T12:30:00.000Z`, label: `Crossed ${label(m)}`, value: daily[idx].netWorth });
    }
  }

  return {
    range,
    points,
    change,
    changePct: first.netWorth ? change / Math.abs(first.netWorth) : 0,
    high: Math.max(...nw),
    low: Math.min(...nw),
    milestones,
  };
}

export function allocation(by: DailyPoint["byCategory"]) {
  const classes = allocationOf(by);
  const total = [...classes.values()].reduce((s, v) => s + v, 0);
  return ALLOCATION_CLASSES.map((c, slot) => ({
    id: c.id,
    label: c.label,
    slot,
    value: classes.get(c.id) ?? 0,
    weight: total ? (classes.get(c.id) ?? 0) / total : 0,
  }));
}

/** Change vs the previous day's close. */
export function todayChange(userId: string, now = new Date()) {
  const live = snapshotAt(userId, now);
  const daily = dailySnapshots(userId, now);
  const today = istDayKey(now);
  const prev = [...daily].reverse().find((p) => p.day < today);
  const base = prev?.netWorth ?? live.netWorth;
  return { abs: live.netWorth - base, pct: base ? (live.netWorth - base) / Math.abs(base) : 0 };
}

export function hasAnyData(userId: string) {
  const r = repo();
  return r.listAccounts(userId).length + r.listAssets(userId).length + r.listLiabilities(userId).length > 0;
}
