/**
 * Date helpers. All timestamps are stored as UTC ISO strings; calendar logic
 * (day buckets, "this month", market hours) is evaluated in Asia/Kolkata.
 */

export const IST_OFFSET_MIN = 330;
const DAY_MS = 86_400_000;

/** Shift a UTC instant into a Date whose UTC fields read as IST wall-clock. */
export function toIstWall(d: Date | number | string): Date {
  const t = typeof d === "object" ? d.getTime() : new Date(d).getTime();
  return new Date(t + IST_OFFSET_MIN * 60_000);
}

/** YYYY-MM-DD of the instant, in IST. */
export function istDayKey(d: Date | number | string): string {
  return toIstWall(d).toISOString().slice(0, 10);
}

/** YYYY-MM of the instant, in IST. */
export function istMonthKey(d: Date | number | string): string {
  return istDayKey(d).slice(0, 7);
}

/** UTC instant for an IST wall-clock date/time. */
export function istInstant(day: string, hh = 0, mm = 0): Date {
  const [y, m, dd] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, dd, hh, mm) - IST_OFFSET_MIN * 60_000);
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + n * DAY_MS).toISOString().slice(0, 10);
}

export function addMonths(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / DAY_MS);
}

/** 0 = Sunday … 6 = Saturday for a YYYY-MM-DD key. */
export function weekday(day: string): number {
  return new Date(day + "T00:00:00Z").getUTCDay();
}

export function isWeekend(day: string): boolean {
  const w = weekday(day);
  return w === 0 || w === 6;
}

export function monthStart(day: string): string {
  return day.slice(0, 8) + "01";
}

export function eachDay(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export function yearFraction(from: string, to: string): number {
  return daysBetween(from, to) / 365;
}
