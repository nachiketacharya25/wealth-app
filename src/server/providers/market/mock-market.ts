import "server-only";
import { addDays, istDayKey, isWeekend, toIstWall } from "@/lib/dates";
import { hashNormal } from "@/server/lib/prng";
import type { ISODate } from "@/server/domain/types";
import type { MarketDataProvider, MarketStatus, PricePoint, Quote } from "../types";
import { INSTRUMENTS, instrument } from "./instruments";

/**
 * DEMO market data. Deterministic simulated prices: a Brownian bridge from a start price
 * to the reference price at the dataset anchor date, then a continuing random walk.
 * Intraday prices move smoothly through NSE hours (09:15–15:30 IST). Mutual fund NAVs
 * update once per day after close, like real AMFI NAVs.
 *
 * Exchange holidays are not modelled in the demo; weekends are.
 */

const ORIGIN: ISODate = "2020-01-01";
const OPEN_MIN = 9 * 60 + 15;
const CLOSE_MIN = 15 * 60 + 30;
const NAV_PUBLISH_MIN = 22 * 60;

interface Series {
  days: ISODate[]; // trading days only
  closes: number[]; // paise
  index: Map<ISODate, number>;
}

export class MockMarketDataProvider implements MarketDataProvider {
  readonly id = "demo-market";
  readonly mode = "DEMO" as const;
  private cache = new Map<string, Series>();

  constructor(private anchorDay: ISODate) {}

  private series(symbol: string, through: ISODate): Series {
    const cached = this.cache.get(symbol);
    if (cached && cached.days[cached.days.length - 1] >= through) return cached;

    const spec = instrument(symbol);
    const dailyVol = spec.vol / Math.sqrt(252);
    const dailyDrift = spec.mu / 252;
    const end = through > this.anchorDay ? through : this.anchorDay;

    const days: ISODate[] = [];
    for (let d = ORIGIN; d <= end; d = addDays(d, 1)) if (!isWeekend(d)) days.push(d);

    // Raw zero-drift walk
    const raw: number[] = [];
    let w = 0;
    for (const d of days) {
      w += dailyVol * hashNormal(symbol, d);
      raw.push(w);
    }
    let anchorIdx = days.findIndex((d) => d >= this.anchorDay);
    if (anchorIdx < 0) anchorIdx = days.length - 1;

    const logRef = Math.log(spec.ref * 100);
    const logStart = logRef - dailyDrift * anchorIdx;
    const rawAtAnchor = raw[anchorIdx];
    const closes = days.map((_, i) => {
      if (i <= anchorIdx) {
        const f = anchorIdx ? i / anchorIdx : 1;
        return Math.exp(logStart + f * (logRef - logStart) + raw[i] - f * rawAtAnchor);
      }
      return Math.exp(logRef + dailyDrift * (i - anchorIdx) + raw[i] - rawAtAnchor);
    });
    const s: Series = { days, closes, index: new Map(days.map((d, i) => [d, i])) };
    this.cache.set(symbol, s);
    return s;
  }

  /** Index of the last trading day on or before `day`. */
  private idxOnOrBefore(s: Series, day: ISODate): number {
    let lo = 0;
    let hi = s.days.length - 1;
    if (day < s.days[0]) return 0;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (s.days[mid] <= day) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  getCloseOn(symbol: string, date: ISODate): number {
    const s = this.series(symbol, date);
    return s.closes[this.idxOnOrBefore(s, date)];
  }

  getHistoricalPrices(symbol: string, from: ISODate, to: ISODate): PricePoint[] {
    const s = this.series(symbol, to);
    const out: PricePoint[] = [];
    for (let i = this.idxOnOrBefore(s, from); i < s.days.length && s.days[i] <= to; i++) {
      out.push({ date: s.days[i], close: s.closes[i] });
    }
    return out;
  }

  getQuote(symbol: string, at: Date = new Date()): Quote {
    const spec = instrument(symbol);
    const today = istDayKey(at);
    const wall = toIstWall(at);
    const minutes = wall.getUTCHours() * 60 + wall.getUTCMinutes() + wall.getUTCSeconds() / 60;
    const s = this.series(symbol, today);
    const tradingToday = !isWeekend(today);
    const todayIdx = this.idxOnOrBefore(s, today);

    let price: number;
    let prevClose: number;

    if (spec.assetClass === "MUTUAL_FUND") {
      // Today's NAV is only known after publication; otherwise latest = previous trading day.
      const published = tradingToday && minutes >= NAV_PUBLISH_MIN;
      const latestIdx = tradingToday && !published ? todayIdx - 1 : todayIdx;
      price = s.closes[latestIdx];
      prevClose = s.closes[Math.max(0, latestIdx - 1)];
    } else if (!tradingToday) {
      price = s.closes[todayIdx];
      prevClose = s.closes[Math.max(0, todayIdx - 1)];
    } else {
      prevClose = s.closes[todayIdx - 1];
      const close = s.closes[todayIdx];
      if (minutes < OPEN_MIN) price = prevClose;
      else if (minutes >= CLOSE_MIN) price = close;
      else {
        const f = (minutes - OPEN_MIN) / (CLOSE_MIN - OPEN_MIN);
        const dayRet = Math.log(close / prevClose);
        const dailyVol = spec.vol / Math.sqrt(252);
        // Smooth deterministic wiggle, pinned to 0 at open and close (bridge envelope).
        const seed = hashNormal(symbol, today, "phase");
        const wiggle =
          0.6 * dailyVol * Math.sqrt(f * (1 - f)) *
          (Math.sin(f * 17.3 + seed * 3) + 0.6 * Math.sin(f * 41.9 + seed * 7) + 0.3 * Math.sin(f * 97.1 + seed));
        price = prevClose * Math.exp(dayRet * f + wiggle);
      }
    }
    const change = price - prevClose;
    return {
      symbol,
      price,
      prevClose,
      change,
      changePct: prevClose ? change / prevClose : 0,
      asOf: at.toISOString(),
      mode: this.mode,
    };
  }

  getPortfolioValue(positions: { symbol: string; quantity: number }[], at?: Date): number {
    return Math.round(positions.reduce((sum, p) => sum + p.quantity * this.getQuote(p.symbol, at).price, 0));
  }

  getMarketStatus(at: Date = new Date()): MarketStatus {
    const today = istDayKey(at);
    const wall = toIstWall(at);
    const minutes = wall.getUTCHours() * 60 + wall.getUTCMinutes();
    let state: MarketStatus["state"] = "CLOSED";
    if (!isWeekend(today)) {
      if (minutes >= OPEN_MIN && minutes < CLOSE_MIN) state = "OPEN";
      else if (minutes >= 9 * 60 && minutes < OPEN_MIN) state = "PRE_OPEN";
    }
    return {
      exchange: "NSE",
      state,
      asOf: at.toISOString(),
      mode: this.mode,
      note: "Simulated prices for demonstration. Not live or delayed exchange data.",
    };
  }

  symbols(): string[] {
    return INSTRUMENTS.map((i) => i.symbol);
  }
}
