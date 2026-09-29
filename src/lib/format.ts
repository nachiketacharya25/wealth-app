/** Presentation formatting (client + server safe). Input money is integer paise. */

const inr0 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function rupees(paise: number): number {
  return paise / 100;
}

/** ₹12,45,820 (Indian digit grouping). */
export function formatINR(paise: number, opts: { decimals?: boolean; sign?: boolean } = {}): string {
  const v = paise / 100;
  const abs = Math.abs(v);
  const body = (opts.decimals ? inr2 : inr0).format(opts.decimals ? abs : Math.round(abs));
  const sign = v < 0 ? "−" : opts.sign && v > 0 ? "+" : "";
  return `${sign}₹${body}`;
}

/** Compact Indian units: ₹1.24 Cr, ₹32.5 L, ₹8.9 K. */
export function formatINRCompact(paise: number, opts: { sign?: boolean } = {}): string {
  const v = paise / 100;
  const abs = Math.abs(v);
  const sign = v < 0 ? "−" : opts.sign && v > 0 ? "+" : "";
  let body: string;
  if (abs >= 1e7) body = `${trim(abs / 1e7, 2)} Cr`;
  else if (abs >= 1e5) body = `${trim(abs / 1e5, 2)} L`;
  else if (abs >= 1e3) body = `${trim(abs / 1e3, 1)} K`;
  else body = inr0.format(Math.round(abs));
  return `${sign}₹${body}`;
}

function trim(n: number, dp: number): string {
  return n.toFixed(dp).replace(/\.?0+$/, "");
}

/** Unit price in paise → ₹1,234.56 */
export function formatPrice(pricePaise: number): string {
  return `₹${inr2.format(pricePaise / 100)}`;
}

export function formatPct(ratio: number, opts: { sign?: boolean; dp?: number } = {}): string {
  const dp = opts.dp ?? 2;
  const v = ratio * 100;
  const sign = v < 0 ? "−" : opts.sign && v > 0 ? "+" : "";
  return `${sign}${Math.abs(v).toFixed(dp)}%`;
}

export function formatUnits(n: number, dp = 3): string {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: dp }).format(n);
}

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const dateShortFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const timeFmt = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
const monthFmt = new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });

export function formatDate(iso: string): string {
  return dateFmt.format(new Date(iso.length === 10 ? iso + "T06:30:00Z" : iso));
}
export function formatDateShort(iso: string): string {
  return dateShortFmt.format(new Date(iso.length === 10 ? iso + "T06:30:00Z" : iso));
}
export function formatTime(iso: string): string {
  return timeFmt.format(new Date(iso));
}
/** "2026-09" → "Sep 26" */
export function formatMonth(key: string): string {
  return monthFmt.format(new Date(key + "-01T00:00:00Z"));
}

export function relativeTime(iso: string, now = Date.now()): string {
  const s = Math.round((now - new Date(iso).getTime()) / 1000);
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  return formatDate(iso);
}

export function toneOf(v: number): "pos" | "neg" | "neu" {
  return v > 0 ? "pos" : v < 0 ? "neg" : "neu";
}
