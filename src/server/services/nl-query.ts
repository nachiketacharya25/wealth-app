/**
 * Deterministic natural-language → transaction filter parser.
 * "Show me all Swiggy transactions above ₹500 this month" →
 *   { merchant: "swiggy", min: 50000, from: <month start>, to: <now> }
 * Rule-based on purpose: predictable, explainable, never invents a filter it didn't read.
 */
import { addDays, addMonths, istDayKey, monthStart } from "@/lib/dates";
import type { PaymentMethod, TransactionType } from "@/server/domain/types";

export interface TxFilter {
  text?: string;
  merchant?: string;
  categories?: string[];
  methods?: PaymentMethod[];
  types?: TransactionType[];
  accounts?: string[];
  direction?: "DEBIT" | "CREDIT";
  min?: number;
  max?: number;
  from?: string; // YYYY-MM-DD inclusive
  to?: string; // YYYY-MM-DD inclusive
}

export interface ParsedQuery {
  filter: TxFilter;
  /** Human-readable chips describing what was understood. */
  understood: string[];
}

const CATEGORY_WORDS: Record<string, string[]> = {
  food: ["food", "dining", "restaurant", "restaurants", "groceries", "grocery", "eating"],
  shopping: ["shopping", "shop"],
  travel: ["travel", "flights", "flight", "hotel", "hotels", "trip", "trips"],
  entertainment: ["entertainment", "movies", "movie", "subscriptions", "streaming"],
  bills: ["bills", "bill", "utilities", "utility", "electricity", "insurance"],
  education: ["education", "courses", "books"],
  healthcare: ["health", "healthcare", "medical", "pharmacy", "medicine"],
  transport: ["transport", "cab", "cabs", "uber", "fuel", "petrol", "commute"],
  rent: ["rent"],
  investments: ["investment", "investments", "sip", "sips"],
  emi: ["emi", "emis", "loan", "loans"],
};

const METHOD_WORDS: [RegExp, PaymentMethod][] = [
  [/\bupi\b/, "UPI"],
  [/\bcredit ?cards?\b|\bcc\b/, "CREDIT_CARD"],
  [/\bdebit ?cards?\b/, "DEBIT_CARD"],
  [/\bcash\b/, "CASH"],
  [/\b(neft|imps|rtgs|bank transfer)\b/, "BANK_TRANSFER"],
  [/\bauto[- ]?debit|nach|mandate\b/, "AUTO_DEBIT"],
];

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

function parseAmount(s: string): number {
  const m = s.replace(/[₹,\s]|rs\.?|inr/gi, "").match(/^([\d.]+)(k|l|lakh|lakhs|cr|crore)?$/i);
  if (!m) return NaN;
  const n = parseFloat(m[1]);
  const unit = (m[2] ?? "").toLowerCase();
  const mult = unit === "k" ? 1e3 : unit.startsWith("l") ? 1e5 : unit.startsWith("c") ? 1e7 : 1;
  return Math.round(n * mult * 100);
}

export function parseQuery(input: string, knownMerchants: string[], now = new Date()): ParsedQuery {
  const understood: string[] = [];
  const filter: TxFilter = {};
  let q = ` ${input.toLowerCase().trim()} `;
  const today = istDayKey(now);
  const AMT = String.raw`((?:₹|rs\.?|inr)?\s?[\d,]+(?:\.\d+)?\s?(?:k|l|lakh|lakhs|cr|crore)?)`;

  // Amount bounds
  const between = q.match(new RegExp(String.raw`between\s+${AMT}\s+(?:and|to|-)\s+${AMT}`));
  if (between) {
    filter.min = parseAmount(between[1]);
    filter.max = parseAmount(between[2]);
    q = q.replace(between[0], " ");
  }
  const above = q.match(new RegExp(String.raw`(?:above|over|more than|greater than|>|at least|min(?:imum)?)\s*${AMT}`));
  if (above) {
    filter.min = parseAmount(above[1]);
    q = q.replace(above[0], " ");
  }
  const below = q.match(new RegExp(String.raw`(?:below|under|less than|<|at most|max(?:imum)?)\s*${AMT}`));
  if (below) {
    filter.max = parseAmount(below[1]);
    q = q.replace(below[0], " ");
  }
  if (filter.min !== undefined && isNaN(filter.min)) delete filter.min;
  if (filter.max !== undefined && isNaN(filter.max)) delete filter.max;
  if (filter.min !== undefined) understood.push(`≥ ₹${(filter.min / 100).toLocaleString("en-IN")}`);
  if (filter.max !== undefined) understood.push(`≤ ₹${(filter.max / 100).toLocaleString("en-IN")}`);

  // Dates
  const setRange = (from: string, to: string, label: string) => {
    filter.from = from;
    filter.to = to;
    understood.push(label);
  };
  if (/\btoday\b/.test(q)) setRange(today, today, "Today");
  else if (/\byesterday\b/.test(q)) setRange(addDays(today, -1), addDays(today, -1), "Yesterday");
  else if (/\bthis week\b/.test(q)) setRange(addDays(today, -((new Date(today).getUTCDay() + 6) % 7)), today, "This week");
  else if (/\blast week\b/.test(q)) {
    const mon = addDays(today, -((new Date(today).getUTCDay() + 6) % 7) - 7);
    setRange(mon, addDays(mon, 6), "Last week");
  } else if (/\bthis month\b/.test(q)) setRange(monthStart(today), today, "This month");
  else if (/\blast month\b/.test(q)) {
    const s = addMonths(monthStart(today), -1);
    setRange(s, addDays(monthStart(today), -1), "Last month");
  } else if (/\bthis year\b/.test(q)) setRange(today.slice(0, 4) + "-01-01", today, "This year");
  else if (/\blast year\b/.test(q)) {
    const y = Number(today.slice(0, 4)) - 1;
    setRange(`${y}-01-01`, `${y}-12-31`, `${y}`);
  } else {
    const lastN = q.match(/\b(?:last|past)\s+(\d+)\s+(day|days|week|weeks|month|months)\b/);
    if (lastN) {
      const n = Number(lastN[1]);
      const unit = lastN[2];
      const from = unit.startsWith("day") ? addDays(today, -n + 1) : unit.startsWith("week") ? addDays(today, -7 * n + 1) : addMonths(today, -n);
      setRange(from, today, `Last ${n} ${unit}`);
    } else {
      const mi = MONTHS.findIndex((m) => new RegExp(`\\b(in\\s+)?${m.slice(0, 3)}(${m.slice(3)})?\\b`).test(q));
      if (mi >= 0) {
        let y = Number(today.slice(0, 4));
        if (mi + 1 > Number(today.slice(5, 7))) y -= 1;
        const s = `${y}-${String(mi + 1).padStart(2, "0")}-01`;
        setRange(s, addDays(addMonths(s, 1), -1), `${MONTHS[mi][0].toUpperCase()}${MONTHS[mi].slice(1)} ${y}`);
      }
    }
  }

  // Payment methods
  const methods = METHOD_WORDS.filter(([re]) => re.test(q)).map(([, m]) => m);
  if (methods.length) {
    filter.methods = methods;
    understood.push(methods.map((m) => m.replace("_", " ").toLowerCase()).join(", "));
  }

  // Direction / type
  if (/\b(income|credited|received|credits?)\b/.test(q)) {
    filter.direction = "CREDIT";
    understood.push("Credits");
  } else if (/\b(spent|spend|spending|expenses?|paid|debits?)\b/.test(q)) {
    filter.direction = "DEBIT";
  }
  if (/\brefunds?\b/.test(q)) {
    filter.types = ["REFUND"];
    understood.push("Refunds");
  } else if (/\bdividends?\b/.test(q)) {
    filter.types = ["DIVIDEND"];
    understood.push("Dividends");
  } else if (/\bsalary\b/.test(q)) {
    filter.types = ["INCOME"];
    filter.merchant = undefined;
    understood.push("Salary & income");
  }

  // Merchant: longest known merchant name contained in the query
  const merchants = [...new Set(knownMerchants.map((m) => m.toLowerCase()))].sort((a, b) => b.length - a.length);
  const hit = merchants.find((m) => m.length >= 3 && new RegExp(`\\b${m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(q));
  if (hit) {
    filter.merchant = hit;
    understood.push(`Merchant: ${knownMerchants.find((m) => m.toLowerCase() === hit)}`);
    q = q.replace(hit, " ");
  }

  // Categories (skip words consumed by a merchant match such as "uber")
  const cats = Object.entries(CATEGORY_WORDS)
    .filter(([, words]) => words.some((w) => new RegExp(`\\b${w}\\b`).test(q)))
    .map(([id]) => id);
  if (cats.length && !hit) {
    filter.categories = cats;
    understood.push(`Category: ${cats.join(", ")}`);
  }

  // Fallback: free text search if nothing structured was understood
  if (!understood.length) filter.text = input.trim();

  return { filter, understood };
}
