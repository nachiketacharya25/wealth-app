import "server-only";
/**
 * DEMO dataset generator.
 *
 * Simulates ~5 years of one fictional Bengaluru professional's finances, day by day, so
 * every balance, holding, loan schedule and net-worth snapshot is *computed* from the same
 * underlying events rather than typed in. Deterministic: same anchor date → same data.
 *
 * Everything produced here is synthetic and is labelled DEMO throughout the product.
 */
import { addDays, addMonths, isWeekend, istDayKey, istInstant, monthStart } from "@/lib/dates";
import { SYSTEM_CATEGORIES } from "@/server/domain/categories";
import type {
  Account,
  Asset,
  Category,
  ConsentRecord,
  DataSource,
  Holding,
  HoldingLot,
  Liability,
  PaymentMethod,
  Transaction,
  TransactionStatus,
  TransactionType,
  Valuation,
} from "@/server/domain/types";
import { amortizationSchedule } from "@/server/finance/amortization";
import { hashNormal, Rng } from "@/server/lib/prng";
import { GOLD_GRAM_PER_GOLDBEES, instrument } from "@/server/providers/market/instruments";
import { MockMarketDataProvider } from "@/server/providers/market/mock-market";
import { STORE_VERSION, type StoreData } from "@/server/repo/schema";

export const DEMO_USER_ID = "usr_demo";
const START = "2021-07-01";
const U = DEMO_USER_ID;
const R = (rupees: number) => Math.round(rupees * 100); // rupees → paise

/* ───────────────────────────── Static entities ───────────────────────────── */

const DS = {
  aa: "ds_aa_demo",
  cards: "ds_cards_demo",
  broker: "ds_broker_demo",
  mf: "ds_mf_demo",
  manual: "ds_manual",
  market: "ds_market_demo",
} as const;

const dataSources: DataSource[] = [
  { id: DS.aa, providerId: "demo-aa", name: "Account Aggregator (demo sandbox)", kind: "ACCOUNT_AGGREGATOR", mode: "DEMO", attribution: "Simulated consent-based bank data. No real bank (FIP) is connected." },
  { id: DS.cards, providerId: "demo-cards", name: "Card statements (demo)", kind: "CREDIT_CARD", mode: "DEMO", attribution: "Simulated credit-card statement data." },
  { id: DS.broker, providerId: "demo-broker", name: "Broker holdings (demo)", kind: "BROKER", mode: "DEMO", attribution: "Simulated read-only holdings. No broker account is connected." },
  { id: DS.mf, providerId: "demo-mf", name: "MF consolidated statement (demo)", kind: "MUTUAL_FUND", mode: "DEMO", attribution: "Simulated mutual-fund folio data." },
  { id: DS.manual, providerId: "manual", name: "Manual entry", kind: "MANUAL", mode: "DEMO", attribution: "Entered by you. Values are as accurate as the last update." },
  { id: DS.market, providerId: "demo-market", name: "Market prices (simulated)", kind: "BROKER", mode: "DEMO", attribution: "Simulated prices and NAVs. Not exchange data." },
];

const A = {
  hdfc: "acc_hdfc_sav",
  icici: "acc_icici_sav",
  sbi: "acc_sbi_sav",
  hdfcCc: "acc_hdfc_cc",
  iciciCc: "acc_icici_cc",
  zerodha: "acc_zerodha",
  mf: "acc_mf",
} as const;

type Channel = "UPI_HDFC" | "UPI_ICICI" | "UPI_SBI" | "HDFC_CC" | "ICICI_CC" | "DEBIT_HDFC";

const CHANNEL: Record<Channel, { account: string; method: PaymentMethod }> = {
  UPI_HDFC: { account: A.hdfc, method: "UPI" },
  UPI_ICICI: { account: A.icici, method: "UPI" },
  UPI_SBI: { account: A.sbi, method: "UPI" },
  HDFC_CC: { account: A.hdfcCc, method: "CREDIT_CARD" },
  ICICI_CC: { account: A.iciciCc, method: "CREDIT_CARD" },
  DEBIT_HDFC: { account: A.hdfc, method: "DEBIT_CARD" },
};

const CARD_ACCOUNTS = new Set<string>([A.hdfcCc, A.iciciCc]);

interface SpendSpec {
  merchant: string | readonly string[];
  cat: string;
  p: number;
  min: number;
  max: number;
  step?: number;
  channels: readonly (readonly [Channel, number])[];
  hours: readonly [number, number];
  weekendBoost?: number;
  from?: string;
}

/** Discretionary spending model — probabilities are per day. */
const SPEND: SpendSpec[] = [
  { merchant: "Swiggy", cat: "food", p: 0.34, min: 180, max: 950, channels: [["UPI_HDFC", 6], ["HDFC_CC", 4]], hours: [19, 23] },
  { merchant: "Zomato", cat: "food", p: 0.17, min: 220, max: 1150, channels: [["UPI_HDFC", 5], ["HDFC_CC", 5]], hours: [12, 23] },
  { merchant: ["Zepto", "Blinkit", "Swiggy Instamart"], cat: "food", p: 0.3, min: 140, max: 1850, channels: [["UPI_HDFC", 7], ["ICICI_CC", 3]], hours: [8, 22] },
  { merchant: "BigBasket", cat: "food", p: 0.05, min: 1400, max: 3900, step: 10, channels: [["ICICI_CC", 1]], hours: [9, 20] },
  { merchant: ["Third Wave Coffee", "Blue Tokai Coffee", "Starbucks"], cat: "food", p: 0.2, min: 180, max: 540, step: 10, channels: [["UPI_HDFC", 1]], hours: [8, 18] },
  { merchant: ["Toit", "Truffles", "Burma Burma", "The Permit Room", "Meghana Foods", "Social"], cat: "food", p: 0.1, weekendBoost: 3, min: 900, max: 4800, step: 10, channels: [["HDFC_CC", 1]], hours: [19, 23] },
  { merchant: "Sri Lakshmi Provision Stores", cat: "food", p: 0.2, min: 40, max: 460, channels: [["UPI_HDFC", 8], ["UPI_SBI", 2]], hours: [7, 21] },
  { merchant: "Uber", cat: "transport", p: 0.24, min: 160, max: 720, channels: [["UPI_HDFC", 5], ["HDFC_CC", 5]], hours: [8, 22] },
  { merchant: "Rapido", cat: "transport", p: 0.2, min: 45, max: 190, channels: [["UPI_HDFC", 7], ["UPI_SBI", 3]], hours: [8, 21] },
  { merchant: "Namma Metro", cat: "transport", p: 0.04, min: 500, max: 500, channels: [["UPI_HDFC", 1]], hours: [8, 10] },
  { merchant: ["HP Petrol Pump", "Indian Oil"], cat: "transport", p: 0.07, min: 1800, max: 3600, step: 50, channels: [["HDFC_CC", 7], ["DEBIT_HDFC", 3]], hours: [8, 21], from: "2022-08-12" },
  { merchant: "FASTag Recharge", cat: "transport", p: 0.03, min: 500, max: 1000, step: 100, channels: [["UPI_HDFC", 1]], hours: [9, 20], from: "2022-08-12" },
  { merchant: "Amazon", cat: "shopping", p: 0.12, min: 250, max: 4800, channels: [["ICICI_CC", 1]], hours: [10, 23] },
  { merchant: "Myntra", cat: "shopping", p: 0.04, min: 800, max: 4200, channels: [["HDFC_CC", 1]], hours: [11, 23] },
  { merchant: "Flipkart", cat: "shopping", p: 0.03, min: 400, max: 6000, channels: [["ICICI_CC", 1]], hours: [10, 23] },
  { merchant: ["Decathlon", "Uniqlo", "H&M"], cat: "shopping", p: 0.03, weekendBoost: 2, min: 900, max: 5500, channels: [["HDFC_CC", 7], ["DEBIT_HDFC", 3]], hours: [12, 21] },
  { merchant: ["Croma", "IKEA"], cat: "shopping", p: 0.006, min: 4000, max: 48000, step: 100, channels: [["HDFC_CC", 1]], hours: [12, 20] },
  { merchant: ["BookMyShow", "PVR INOX"], cat: "entertainment", p: 0.05, weekendBoost: 2.5, min: 380, max: 1650, channels: [["HDFC_CC", 6], ["UPI_HDFC", 4]], hours: [11, 22] },
  { merchant: "Apollo Pharmacy", cat: "healthcare", p: 0.05, min: 120, max: 1400, channels: [["UPI_HDFC", 1]], hours: [9, 21] },
  { merchant: "Practo", cat: "healthcare", p: 0.01, min: 500, max: 900, step: 50, channels: [["UPI_HDFC", 1]], hours: [9, 19] },
  { merchant: "Manipal Hospitals", cat: "healthcare", p: 0.004, min: 2500, max: 14000, step: 50, channels: [["HDFC_CC", 1]], hours: [9, 18] },
  { merchant: "Udemy", cat: "education", p: 0.01, min: 449, max: 649, step: 100, channels: [["ICICI_CC", 1]], hours: [20, 23] },
  { merchant: "Amazon Kindle", cat: "education", p: 0.02, min: 149, max: 499, step: 10, channels: [["ICICI_CC", 1]], hours: [20, 23] },
  { merchant: "IRCTC", cat: "travel", p: 0.009, min: 600, max: 2800, step: 5, channels: [["UPI_SBI", 7], ["UPI_HDFC", 3]], hours: [9, 22] },
];

const SWEEP_UNIVERSE: readonly (readonly [string, number])[] = [
  ["RELIANCE", 1], ["TCS", 0.8], ["HDFCBANK", 1], ["INFY", 0.8], ["ICICIBANK", 1], ["ITC", 0.7],
  ["LT", 0.7], ["BHARTIARTL", 0.7], ["TITAN", 0.6], ["ASIANPAINT", 0.5], ["SUNPHARMA", 0.6],
  ["NIFTYBEES", 1.4], ["GOLDBEES", 0.8], ["MON100", 0.6],
];

const SIPS = [
  { symbol: "PPFAS-FLEXI", amount: 10000, day: 7, from: "2021-07-01", name: "Parag Parikh Flexi Cap" },
  { symbol: "UTI-NIFTY50", amount: 10000, day: 7, from: "2021-07-01", name: "UTI Nifty 50 Index" },
  { symbol: "NIPPON-SMALL", amount: 5000, day: 15, from: "2022-01-01", name: "Nippon India Small Cap" },
  { symbol: "HDFC-MIDCAP", amount: 5000, day: 15, from: "2023-06-01", name: "HDFC Mid Cap" },
];

/** Positions transferred in before the transaction window began. */
const OPENING_LOTS: { account: string; symbol: string; date: string; qty?: number; amount?: number }[] = [
  { account: A.zerodha, symbol: "HDFCBANK", date: "2020-03-26", qty: 120 },
  { account: A.zerodha, symbol: "RELIANCE", date: "2020-04-07", qty: 60 },
  { account: A.zerodha, symbol: "INFY", date: "2020-05-12", qty: 50 },
  { account: A.zerodha, symbol: "TCS", date: "2020-06-15", qty: 20 },
  { account: A.zerodha, symbol: "NIFTYBEES", date: "2020-08-03", qty: 300 },
  { account: A.zerodha, symbol: "ITC", date: "2020-09-01", qty: 250 },
  { account: A.zerodha, symbol: "RELIANCE", date: "2020-11-10", qty: 40 },
  { account: A.zerodha, symbol: "BHARTIARTL", date: "2020-10-19", qty: 90 },
  { account: A.zerodha, symbol: "SUNPHARMA", date: "2020-12-07", qty: 80 },
  { account: A.zerodha, symbol: "ASIANPAINT", date: "2021-01-12", qty: 30 },
  { account: A.zerodha, symbol: "LT", date: "2021-02-22", qty: 25 },
  { account: A.zerodha, symbol: "MON100", date: "2021-03-15", qty: 250 },
  { account: A.mf, symbol: "PPFAS-FLEXI", date: "2020-06-10", amount: 100000 },
  { account: A.mf, symbol: "UTI-NIFTY50", date: "2021-01-15", amount: 50000 },
];

const HOME_LOAN = { principal: R(5800000), rateBps: 840, tenure: 240, start: "2023-03-20", emiDay: 5 };
const CAR_LOAN = { principal: R(800000), rateBps: 910, tenure: 60, start: "2022-08-08", emiDay: 10 };

function salaryFor(d: string): number {
  if (d < "2022-04-01") return 145000;
  if (d < "2023-04-01") return 162000;
  if (d < "2024-04-01") return 195000;
  if (d < "2025-04-01") return 212000;
  if (d < "2026-04-01") return 228000;
  return 246000;
}
const BONUS: Record<string, number> = { "2022": 220000, "2023": 260000, "2024": 310000, "2025": 340000, "2026": 380000 };

function lastWeekdayOfMonth(d: string): string {
  let x = addDays(addMonths(monthStart(d), 1), -1);
  while (isWeekend(x)) x = addDays(x, -1);
  return x;
}

function nextWeekday(d: string): string {
  let x = d;
  while (isWeekend(x)) x = addDays(x, 1);
  return x;
}

/* ───────────────────────────── Simulation ───────────────────────────── */

interface Draft {
  account: string;
  at: Date;
  amount: number; // paise
  direction: "DEBIT" | "CREDIT";
  type: TransactionType;
  method: PaymentMethod;
  merchant: string;
  cat: string;
  ref?: string;
  notes?: string;
  status?: TransactionStatus;
  recurringKey?: string;
}

interface SimOutput {
  txns: Transaction[];
  balances: Record<string, number>;
  lots: Map<string, HoldingLot[]>; // key `${account}|${symbol}`
  minHdfc: number;
  sbiFrozenBalance: number;
  cryptoBuys: { date: string; amount: number }[];
  ppfContribs: { date: string; amount: number }[];
}

function simulate(opts: {
  now: Date;
  today: string;
  sbiFreeze: string;
  startHdfc: number;
  market: MockMarketDataProvider;
}): SimOutput {
  const { now, today, sbiFreeze, market } = opts;
  const bal: Record<string, number> = {
    [A.hdfc]: opts.startHdfc,
    [A.icici]: R(62000),
    [A.sbi]: R(41500),
    [A.hdfcCc]: 0,
    [A.iciciCc]: 0,
  };
  const statement: Record<string, number> = { [A.hdfcCc]: 0, [A.iciciCc]: 0 };
  const txns: Transaction[] = [];
  const lots = new Map<string, HoldingLot[]>();
  const cryptoBuys: SimOutput["cryptoBuys"] = [];
  const ppfContribs: SimOutput["ppfContribs"] = [];
  let minHdfc = Infinity;
  let sbiFrozenBalance = bal[A.sbi];
  let seq = 0;
  const homeSchedule = amortizationSchedule(HOME_LOAN.principal, HOME_LOAN.rateBps, HOME_LOAN.tenure, "2023-04-05");
  const carSchedule = amortizationSchedule(CAR_LOAN.principal, CAR_LOAN.rateBps, CAR_LOAN.tenure, "2022-09-10");
  const homeEmiByDate = new Map(homeSchedule.map((r) => [r.date, r.emi]));
  const carEmiByDate = new Map(carSchedule.map((r) => [r.date, r.emi]));
  const pendingCutoff = now.getTime() - 36 * 3600_000;

  const addLot = (account: string, symbol: string, lot: HoldingLot) => {
    const k = `${account}|${symbol}`;
    const arr = lots.get(k) ?? [];
    arr.push(lot);
    lots.set(k, arr);
  };
  const qtyHeld = (account: string, symbol: string, on: string) =>
    (lots.get(`${account}|${symbol}`) ?? []).filter((l) => l.date <= on).reduce((s, l) => s + l.quantity, 0);

  for (const o of OPENING_LOTS) {
    const price = market.getCloseOn(o.symbol, o.date);
    const qty = o.qty ?? Math.round((R(o.amount!) / price) * 1000) / 1000;
    addLot(o.account, o.symbol, { date: o.date, quantity: qty, price });
  }

  const commit = (d: Draft) => {
    if (d.at.getTime() > now.getTime()) return;
    const day = istDayKey(d.at);
    if (d.account === A.sbi && day > sbiFreeze) return;
    let status: TransactionStatus = d.status ?? "POSTED";
    if (status === "POSTED" && CARD_ACCOUNTS.has(d.account) && d.direction === "DEBIT" && d.at.getTime() > pendingCutoff) {
      status = "PENDING";
    }
    const t: Transaction = {
      id: `txn_${(++seq).toString(36).padStart(6, "0")}`,
      userId: U,
      accountId: d.account,
      postedAt: d.at.toISOString(),
      amount: d.amount,
      direction: d.direction,
      type: d.type,
      method: d.method,
      merchant: d.merchant,
      categoryId: d.cat,
      referenceId: d.ref,
      notes: d.notes,
      status,
      dataSourceId: CARD_ACCOUNTS.has(d.account) ? DS.cards : DS.aa,
      recurringKey: d.recurringKey,
    };
    txns.push(t);
    if (status !== "POSTED") return;
    const sign = CARD_ACCOUNTS.has(d.account) ? (d.direction === "DEBIT" ? 1 : -1) : d.direction === "CREDIT" ? 1 : -1;
    bal[d.account] += sign * d.amount;
    if (d.account === A.hdfc) minHdfc = Math.min(minHdfc, bal[A.hdfc]);
  };

  const refFor = (rng: Rng, method: PaymentMethod) => {
    const digits = (n: number) => Array.from({ length: n }, () => rng.int(0, 9)).join("");
    switch (method) {
      case "UPI":
        return digits(12);
      case "CREDIT_CARD":
      case "DEBIT_CARD":
        return `AUTH${digits(6)}`;
      case "AUTO_DEBIT":
        return `NACH${digits(10)}`;
      default:
        return `N${digits(15)}`;
    }
  };

  const transfer = (rng: Rng, day: string, h: number, from: string, to: string, amount: number, fromLabel: string, toLabel: string, notes?: string) => {
    const at = istInstant(day, h, rng.int(0, 59));
    const ref = refFor(rng, "BANK_TRANSFER");
    commit({ account: from, at, amount, direction: "DEBIT", type: "TRANSFER", method: "BANK_TRANSFER", merchant: toLabel, cat: "transfer", ref, notes });
    commit({ account: to, at: new Date(at.getTime() + 60_000), amount, direction: "CREDIT", type: "TRANSFER", method: "BANK_TRANSFER", merchant: fromLabel, cat: "transfer", ref, notes });
  };

  let sweptMonth = "";

  for (let day = START; day <= today; day = addDays(day, 1)) {
    const rng = new Rng(`day|${day}`);
    const aux = new Rng(`aux|${day}`);
    const dom = Number(day.slice(8, 10));
    const month = Number(day.slice(5, 7));
    const year = day.slice(0, 4);
    const wkend = isWeekend(day);
    const sbiLive = day <= sbiFreeze;
    const drafts: Draft[] = [];
    const scale = Math.pow(salaryFor(day) / 246000, 0.6);
    const at = (h1: number, h2: number) => istInstant(day, rng.int(h1, Math.max(h1, h2 - 1)), rng.int(0, 59));
    const push = (d: Omit<Draft, "ref"> & { ref?: string }) => drafts.push({ ...d, ref: d.ref ?? refFor(rng, d.method) });

    /* Morning housekeeping: keep ICICI and SBI funded from the salary account. */
    if (dom === 1) {
      if (bal[A.icici] < R(60000)) transfer(aux, day, 9, A.hdfc, A.icici, R(75000), "HDFC Bank ••4821", "ICICI Bank ••1937", "Self transfer");
      else if (bal[A.icici] > R(260000)) transfer(aux, day, 9, A.icici, A.hdfc, R(150000), "ICICI Bank ••1937", "HDFC Bank ••4821", "Self transfer");
      if (sbiLive && bal[A.sbi] < R(15000)) transfer(aux, day, 9, A.hdfc, A.sbi, R(25000), "HDFC Bank ••4821", "SBI ••0562", "Self transfer");
    }

    /* Fixed monthly flows */
    if (dom === 2) {
      const amt = day < "2024-04-01" ? 15000 : 20000;
      push({ account: A.hdfc, at: at(9, 11), amount: R(amt), direction: "DEBIT", type: "EXPENSE", method: "UPI", merchant: "Sunita Mehta", cat: "cat_family", notes: "Monthly support — Mom", recurringKey: "family" });
    }
    if (dom === 3) {
      const rent = day < "2024-06-01" ? 32000 : day < "2025-06-01" ? 36000 : 40000;
      push({ account: A.hdfc, at: at(9, 12), amount: R(rent), direction: "DEBIT", type: "EXPENSE", method: "UPI", merchant: "Ramesh Iyer (Landlord)", cat: "rent", notes: "Rent — Indiranagar flat", recurringKey: "rent" });
    }
    if (dom === 4 && day >= "2023-05-01") {
      const rentIn = day < "2025-05-01" ? 28000 : 30000;
      push({ account: A.icici, at: at(10, 14), amount: R(rentIn), direction: "CREDIT", type: "INCOME", method: "BANK_TRANSFER", merchant: "Karthik Rao (Tenant)", cat: "income", notes: "Rental income — Whitefield apartment", recurringKey: "rent-in" });
    }
    const homeEmi = homeEmiByDate.get(day);
    if (homeEmi) push({ account: A.hdfc, at: at(6, 8), amount: homeEmi, direction: "DEBIT", type: "EMI", method: "AUTO_DEBIT", merchant: "HDFC Bank Home Loan", cat: "emi", notes: "Home loan EMI", recurringKey: "home-emi" });
    const carEmi = carEmiByDate.get(day);
    if (carEmi) push({ account: A.icici, at: at(6, 8), amount: carEmi, direction: "DEBIT", type: "EMI", method: "AUTO_DEBIT", merchant: "ICICI Bank Car Loan", cat: "emi", notes: "Car loan EMI", recurringKey: "car-emi" });

    for (const sip of SIPS) {
      if (dom !== sip.day || day < sip.from) continue;
      const navDay = nextWeekday(day);
      const nav = market.getCloseOn(sip.symbol, navDay);
      const units = Math.round((R(sip.amount) / nav) * 1000) / 1000;
      addLot(A.mf, sip.symbol, { date: navDay, quantity: units, price: nav });
      push({ account: A.hdfc, at: at(7, 9), amount: R(sip.amount), direction: "DEBIT", type: "INVESTMENT", method: "AUTO_DEBIT", merchant: `SIP · ${sip.name}`, cat: "investments", notes: `${units.toFixed(3)} units @ ₹${(nav / 100).toFixed(4)}`, recurringKey: `sip-${sip.symbol}` });
    }

    // Subscriptions & bills
    const sub = (d: number, merchant: string, amount: number, ch: Channel, cat: string, from = START) => {
      if (dom === d && day >= from) push({ account: CHANNEL[ch].account, at: at(3, 7), amount: R(amount), direction: "DEBIT", type: "EXPENSE", method: CHANNEL[ch].method, merchant, cat, recurringKey: merchant.toLowerCase() });
    };
    sub(8, "Netflix", 649, "HDFC_CC", "entertainment");
    sub(21, "Spotify", 139, "ICICI_CC", "entertainment");
    sub(25, "YouTube Premium", 149, "HDFC_CC", "entertainment", "2022-03-01");
    sub(11, "Apple iCloud+", 75, "HDFC_CC", "bills");
    sub(12, "Airtel Xstream Fiber", 1178, "HDFC_CC", "bills");
    sub(14, "Jio Postpaid", 449, "HDFC_CC", "bills");
    sub(20, "Cult.fit", 1899, "HDFC_CC", "healthcare", "2023-01-01");
    if (dom === 18) {
      const summer = [3, 4, 5].includes(month) ? 1.5 : 1;
      push({ account: A.hdfc, at: at(9, 21), amount: rng.rupees(900 * summer, 2100 * summer), direction: "DEBIT", type: "EXPENSE", method: "UPI", merchant: "BESCOM Electricity", cat: "bills", recurringKey: "bescom" });
    }
    // Annual
    const yearly = (m: number, d: number, merchant: string, amount: number, ch: Channel, cat: string) => {
      if (month === m && dom === d) push({ account: CHANNEL[ch].account, at: at(9, 18), amount: R(amount), direction: "DEBIT", type: "EXPENSE", method: CHANNEL[ch].method, merchant, cat, recurringKey: merchant.toLowerCase() });
    };
    yearly(1, 12, "Amazon Prime", 1499, "ICICI_CC", "entertainment");
    yearly(11, 20, "HDFC ERGO Health Insurance", 24380, "HDFC_CC", "bills");
    yearly(8, 2, "JioHotstar", 1499, "HDFC_CC", "entertainment");
    yearly(9, 9, "Coursera Plus", 3999, "HDFC_CC", "education");
    if (month === 2 && dom === 3) push({ account: A.hdfc, at: at(7, 9), amount: R(18960), direction: "DEBIT", type: "EXPENSE", method: "AUTO_DEBIT", merchant: "HDFC Life Click 2 Protect", cat: "bills", notes: "Term insurance premium", recurringKey: "term-insurance" });

    // PPF contribution each March (skipped the year of the home purchase)
    if (month === 3 && dom === 25 && year !== "2023") {
      push({ account: A.hdfc, at: at(10, 16), amount: R(150000), direction: "DEBIT", type: "INVESTMENT", method: "BANK_TRANSFER", merchant: "SBI PPF Account", cat: "investments", notes: "PPF annual contribution" });
      if (istDayKey(istInstant(day, 12)) <= today) ppfContribs.push({ date: day, amount: R(150000) });
    }

    // Salary & bonus
    if (day === lastWeekdayOfMonth(day)) {
      push({ account: A.hdfc, at: at(10, 14), amount: R(salaryFor(day)), direction: "CREDIT", type: "INCOME", method: "BANK_TRANSFER", merchant: "Northwind Labs India Pvt Ltd", cat: "income", notes: "Salary", recurringKey: "salary" });
      if (month === 5 && BONUS[year]) push({ account: A.hdfc, at: at(15, 18), amount: R(BONUS[year]), direction: "CREDIT", type: "INCOME", method: "BANK_TRANSFER", merchant: "Northwind Labs India Pvt Ltd", cat: "income", notes: "Annual performance bonus" });
    }

    // Credit-card bill payments (pay last statement in full)
    if (dom === 5 && statement[A.hdfcCc] > 0) {
      const amt = statement[A.hdfcCc];
      const t = at(18, 21);
      push({ account: A.hdfc, at: t, amount: amt, direction: "DEBIT", type: "TRANSFER", method: "BANK_TRANSFER", merchant: "HDFC Bank Credit Card ••7710", cat: "transfer", notes: "Credit card bill payment" });
      push({ account: A.hdfcCc, at: new Date(t.getTime() + 120_000), amount: amt, direction: "CREDIT", type: "TRANSFER", method: "BANK_TRANSFER", merchant: "Payment received — thank you", cat: "transfer" });
    }
    if (dom === 6 && statement[A.iciciCc] > 0) {
      const amt = statement[A.iciciCc];
      const t = at(18, 21);
      push({ account: A.icici, at: t, amount: amt, direction: "DEBIT", type: "TRANSFER", method: "BANK_TRANSFER", merchant: "ICICI Amazon Pay Credit Card ••3304", cat: "transfer", notes: "Credit card bill payment" });
      push({ account: A.iciciCc, at: new Date(t.getTime() + 120_000), amount: amt, direction: "CREDIT", type: "TRANSFER", method: "BANK_TRANSFER", merchant: "Payment received — thank you", cat: "transfer" });
    }

    // One-off life events
    if (day === "2021-11-10" || day === "2022-06-20") {
      const amt = day === "2021-11-10" ? 150000 : 50000;
      push({ account: A.hdfc, at: at(20, 22), amount: R(amt), direction: "DEBIT", type: "INVESTMENT", method: "BANK_TRANSFER", merchant: "CoinDCX", cat: "investments", notes: "Crypto purchase (BTC/ETH)" });
      cryptoBuys.push({ date: day, amount: R(amt) });
    }
    if (day === "2022-08-08") {
      push({ account: A.hdfc, at: at(11, 13), amount: R(640000), direction: "DEBIT", type: "TRANSFER", method: "BANK_TRANSFER", merchant: "Advaith Hyundai", cat: "transfer", notes: "Car down payment — Hyundai Creta SX" });
    }
    if (day === "2023-03-20") {
      push({ account: A.hdfc, at: at(11, 12), amount: R(1400000), direction: "DEBIT", type: "TRANSFER", method: "BANK_TRANSFER", merchant: "Prestige Estates Projects Ltd", cat: "transfer", notes: "Apartment down payment — Whitefield" });
      push({ account: A.hdfc, at: at(14, 16), amount: R(412000), direction: "DEBIT", type: "EXPENSE", method: "BANK_TRANSFER", merchant: "Sub-Registrar Office, KR Puram", cat: "other", notes: "Stamp duty & registration" });
    }
    if (day === "2024-06-12") transfer(aux, day, 10, A.hdfc, A.icici, R(150000), "HDFC Bank ••4821", "ICICI Bank ••1937", "Funds for fixed deposit");
    if (day === "2024-06-14") push({ account: A.icici, at: at(11, 12), amount: R(200000), direction: "DEBIT", type: "INVESTMENT", method: "BANK_TRANSFER", merchant: "ICICI Bank Fixed Deposit", cat: "investments", notes: "FD 3Y @ 7.10% p.a." });

    // ATM withdrawals
    if (rng.chance(0.045)) push({ account: A.hdfc, at: at(10, 20), amount: rng.rupees(2000, 5000, 500), direction: "DEBIT", type: "WITHDRAWAL", method: "DEBIT_CARD", merchant: "HDFC Bank ATM, Indiranagar", cat: "transfer" });

    // Trips
    if (rng.chance(0.011)) {
      push({ account: A.hdfcCc, at: at(20, 23), amount: Math.round(rng.rupees(4500, 16000, 10) * scale), direction: "DEBIT", type: "EXPENSE", method: "CREDIT_CARD", merchant: rng.pick(["IndiGo", "Air India", "Akasa Air"]), cat: "travel" });
      if (rng.chance(0.8)) push({ account: A.hdfcCc, at: at(20, 23), amount: Math.round(rng.rupees(5200, 26000, 10) * scale), direction: "DEBIT", type: "EXPENSE", method: "CREDIT_CARD", merchant: rng.pick(["MakeMyTrip", "Airbnb", "Taj Hotels", "Booking.com"]), cat: "travel" });
    }

    // Discretionary spending
    for (const s of SPEND) {
      if (s.from && day < s.from) continue;
      const p = s.p * (wkend && s.weekendBoost ? s.weekendBoost : 1);
      if (!rng.chance(p)) continue;
      let ch = rng.weighted(s.channels);
      if (ch === "UPI_SBI" && !sbiLive) ch = "UPI_HDFC";
      const merchant = typeof s.merchant === "string" ? s.merchant : rng.pick(s.merchant);
      const amount = Math.max(R(10), Math.round(rng.rupees(s.min, s.max, s.step ?? 1) * (s.min === s.max ? 1 : scale)));
      const { account, method } = CHANNEL[ch];
      const when = at(s.hours[0], s.hours[1]);
      // ~1.5% of UPI payments fail and are retried a few minutes later.
      if (method === "UPI" && rng.chance(0.015)) {
        push({ account, at: when, amount, direction: "DEBIT", type: "EXPENSE", method, merchant, cat: s.cat, status: "FAILED", notes: "Declined by remitter bank — U30" });
        push({ account, at: new Date(when.getTime() + rng.int(2, 6) * 60_000), amount, direction: "DEBIT", type: "EXPENSE", method, merchant, cat: s.cat });
        continue;
      }
      push({ account, at: when, amount, direction: "DEBIT", type: "EXPENSE", method, merchant, cat: s.cat });
    }

    // Refunds
    if (rng.chance(0.02)) push({ account: A.iciciCc, at: at(10, 20), amount: rng.rupees(300, 3000), direction: "CREDIT", type: "REFUND", method: "CREDIT_CARD", merchant: rng.pick(["Amazon", "Flipkart"]), cat: "shopping", notes: "Order return refund" });

    // Dividends (credited to the linked bank account)
    if (dom === 20) {
      for (const [symbol] of SWEEP_UNIVERSE) {
        const spec = instrument(symbol);
        if (!spec.divMonths?.includes(month) || !spec.divYield) continue;
        const qty = qtyHeld(A.zerodha, symbol, day);
        if (!qty) continue;
        const amount = Math.round((qty * market.getCloseOn(symbol, day) * spec.divYield) / spec.divMonths.length);
        if (amount < R(50)) continue;
        push({ account: A.hdfc, at: at(9, 12), amount, direction: "CREDIT", type: "DIVIDEND", method: "BANK_TRANSFER", merchant: `${spec.name} — Dividend`, cat: "income", notes: `${qty} shares` });
      }
    }

    drafts.sort((a, b) => a.at.getTime() - b.at.getTime());
    for (const d of drafts) commit(d);

    /* End of day: statements, interest, sweeps */
    const isMonthEnd = addDays(day, 1).slice(8, 10) === "01";
    if (isMonthEnd) {
      statement[A.hdfcCc] = bal[A.hdfcCc];
      statement[A.iciciCc] = bal[A.iciciCc];
    }
    if (["03-31", "06-30", "09-30", "12-31"].includes(day.slice(5))) {
      const credit = (acc: string, rate: number, label: string) => {
        if (acc === A.sbi && !sbiLive) return;
        const amount = Math.round((bal[acc] * rate) / 4);
        if (amount > 0) commit({ account: acc, at: istInstant(day, 23, 30), amount, direction: "CREDIT", type: "INTEREST", method: "BANK_TRANSFER", merchant: label, cat: "income", ref: refFor(aux, "BANK_TRANSFER"), recurringKey: `interest-${acc}` });
      };
      credit(A.hdfc, 0.03, "HDFC Bank — Savings interest");
      credit(A.icici, 0.03, "ICICI Bank — Savings interest");
      credit(A.sbi, 0.027, "SBI — Savings interest");
    }

    const monthKey = day.slice(0, 7);
    if (dom >= 26 && !wkend && sweptMonth !== monthKey) {
      sweptMonth = monthKey;
      const beforeHome = day < "2023-03-20";
      const keep = beforeHome ? R(2400000) : R(220000);
      const excess = bal[A.hdfc] - keep - R(60000);
      if (excess > 0) {
        const sweep = new Rng(`sweep|${day}`);
        const budget = Math.min(Math.floor(excess / R(10000)) * R(10000), R(500000));
        const picks = new Set<string>();
        const n = budget > R(150000) ? 3 : budget > R(60000) ? 2 : 1;
        while (picks.size < n) picks.add(sweep.weighted(SWEEP_UNIVERSE));
        let spent = 0;
        const bought: string[] = [];
        for (const symbol of picks) {
          const price = market.getCloseOn(symbol, day);
          const qty = Math.floor(budget / n / price);
          if (qty <= 0) continue;
          addLot(A.zerodha, symbol, { date: day, quantity: qty, price });
          spent += Math.round(qty * price);
          bought.push(`${qty} ${symbol}`);
        }
        if (spent > 0) {
          const amount = Math.ceil(spent / 100) * 100;
          commit({ account: A.hdfc, at: istInstant(day, 9, 5), amount, direction: "DEBIT", type: "INVESTMENT", method: "BANK_TRANSFER", merchant: "Zerodha Broking Ltd", cat: "investments", ref: refFor(sweep, "BANK_TRANSFER"), notes: `Funds added · bought ${bought.join(", ")}` });
        }
      }
    }
    if (day === sbiFreeze) sbiFrozenBalance = bal[A.sbi];
  }

  return { txns, balances: bal, lots, minHdfc, sbiFrozenBalance, cryptoBuys, ppfContribs };
}

/* ─────────────────────────── Manual asset valuations ─────────────────────────── */

function monthlyDates(from: string, to: string, day = 1): string[] {
  const out: string[] = [];
  let d = from.slice(0, 8) + String(day).padStart(2, "0");
  if (d < from) d = addMonths(d, 1);
  for (; d <= to; d = addMonths(d, 1)) out.push(d);
  return out;
}

function epfValuations(today: string): Valuation[] {
  let bal = R(310000);
  const out: Valuation[] = [{ date: START, value: bal }];
  for (const d of monthlyDates(addMonths(START, 1), today)) {
    bal += Math.round(R(salaryFor(d)) * 0.4 * 0.1567); // employee 12% + employer 3.67% of basic (≈ 40% of pay)
    if (d.slice(5, 7) === "04") bal += Math.round(bal * 0.0815);
    out.push({ date: d, value: bal });
  }
  return out;
}

function ppfValuations(today: string, contribs: { date: string; amount: number }[]): Valuation[] {
  let bal = R(240000);
  const out: Valuation[] = [{ date: START, value: bal }];
  for (let y = 2022; y <= Number(today.slice(0, 4)); y++) {
    const c = contribs.find((x) => x.date.startsWith(`${y}-03`));
    if (c) {
      bal += c.amount;
      out.push({ date: c.date, value: bal });
    }
    const credit = `${y}-03-31`;
    if (credit <= today) {
      bal += Math.round(bal * 0.071);
      out.push({ date: credit, value: bal });
    }
  }
  return out;
}

function fdValuations(today: string): Valuation[] {
  const principal = R(200000);
  const start = "2024-06-14";
  return [start, ...monthlyDates(addDays(start, 1), today, 14)].map((d) => {
    const years = (Date.parse(d) - Date.parse(start)) / (365 * 86_400_000);
    return { date: d, value: Math.round(principal * Math.pow(1 + 0.071 / 4, 4 * years)) };
  });
}

function goldValuations(market: MockMarketDataProvider, today: string): Valuation[] {
  const grams = 64 * 0.916;
  return monthlyDates("2021-07-01", today).concat(today).map((d) => ({
    date: d,
    value: Math.round(grams * market.getCloseOn("GOLDBEES", d) * GOLD_GRAM_PER_GOLDBEES),
  }));
}

function cryptoValuations(buys: { date: string; amount: number }[], today: string): Valuation[] {
  if (!buys.length) return [];
  // Synthetic high-volatility index (annual vol ≈ 70%), bridged to end ~12% above first cost.
  const days: string[] = [];
  for (let d = buys[0].date; d <= today; d = addDays(d, 1)) days.push(d);
  const vol = 0.7 / Math.sqrt(365);
  let w = 0;
  const raw = days.map((d) => (w += vol * hashNormal("crypto", d)));
  const endLog = Math.log(1.12);
  const idx = raw.map((r, i) => {
    const f = i / (days.length - 1 || 1);
    return Math.exp(f * endLog + r - f * raw[raw.length - 1]);
  });
  const indexOn = new Map(days.map((d, i) => [d, idx[i]]));
  const points = days.filter((_, i) => i % 7 === 0 || i === days.length - 1);
  return points.map((d) => ({
    date: d,
    value: Math.round(buys.filter((b) => b.date <= d).reduce((s, b) => s + b.amount * (indexOn.get(d)! / indexOn.get(b.date)!), 0)),
  }));
}

/* ──────────────────────────────── Build ──────────────────────────────── */

export function buildSeed(now: Date, passwordHash: string, email: string): StoreData {
  const today = istDayKey(now);
  const market = new MockMarketDataProvider(today);
  const sbiFreeze = addDays(today, -47);

  // Solve for an opening balance that never lets the salary account dip below ₹40k.
  let startHdfc = R(600000);
  let sim = simulate({ now, today, sbiFreeze, startHdfc, market });
  for (let i = 0; i < 8 && sim.minHdfc < R(40000); i++) {
    startHdfc += R(40000) - sim.minHdfc;
    sim = simulate({ now, today, sbiFreeze, startHdfc, market });
  }

  const nowIso = now.toISOString();
  const recentSync = (mins: number) => new Date(now.getTime() - mins * 60_000).toISOString();
  const yearAhead = new Date(now.getTime() + 300 * 86_400_000).toISOString();

  const consents: ConsentRecord[] = [
    {
      id: "cns_aa_primary", userId: U, providerId: "demo-aa", providerName: "Account Aggregator (demo sandbox)",
      purpose: "Aggregated statement and spending analytics for your own use",
      dataTypes: ["Deposit account profile", "Balance", "Transactions", "Term deposits"],
      accountIds: [A.hdfc, A.icici], status: "ACTIVE",
      grantedAt: "2024-11-02T05:12:00.000Z", expiresAt: yearAhead, fetchFrequency: "Up to 4 times a day",
      artefactRef: "demo-consent-7f3c2a91",
    },
    {
      id: "cns_aa_sbi", userId: U, providerId: "demo-aa", providerName: "Account Aggregator (demo sandbox)",
      purpose: "Aggregated statement and spending analytics for your own use",
      dataTypes: ["Deposit account profile", "Balance", "Transactions"],
      accountIds: [A.sbi], status: "EXPIRED",
      grantedAt: "2025-08-02T06:40:00.000Z", expiresAt: istInstant(sbiFreeze, 23, 59).toISOString(), fetchFrequency: "Once a day",
      artefactRef: "demo-consent-1b88e0d4",
    },
    {
      id: "cns_cards", userId: U, providerId: "demo-cards", providerName: "Card statements (demo)",
      purpose: "Card spending analytics",
      dataTypes: ["Card statement", "Transactions", "Outstanding & limit"],
      accountIds: [A.hdfcCc, A.iciciCc], status: "ACTIVE",
      grantedAt: "2024-11-02T05:15:00.000Z", expiresAt: yearAhead, fetchFrequency: "Up to 4 times a day",
      artefactRef: "demo-consent-c41d77e2",
    },
    {
      id: "cns_broker", userId: U, providerId: "demo-broker", providerName: "Broker holdings (demo)",
      purpose: "Read-only portfolio tracking (no trading permissions)",
      dataTypes: ["Holdings", "Tradebook"],
      accountIds: [A.zerodha], status: "ACTIVE",
      grantedAt: "2024-11-03T14:02:00.000Z", expiresAt: yearAhead, fetchFrequency: "Daily",
      artefactRef: "demo-consent-0e9a5b13",
    },
    {
      id: "cns_mf", userId: U, providerId: "demo-mf", providerName: "MF consolidated statement (demo)",
      purpose: "Read-only mutual fund tracking",
      dataTypes: ["Folios", "Units", "Transactions"],
      accountIds: [A.mf], status: "ACTIVE",
      grantedAt: "2024-11-03T14:05:00.000Z", expiresAt: yearAhead, fetchFrequency: "Daily",
      artefactRef: "demo-consent-5d2f8c60",
    },
  ];

  const accounts: Account[] = [
    { id: A.hdfc, userId: U, name: "HDFC Bank Savings", institution: "HDFC Bank", type: "SAVINGS", group: "BANK", maskedNumber: "XXXX4821", balance: sim.balances[A.hdfc], currency: "INR", dataSourceId: DS.aa, status: "CONNECTED", lastSyncedAt: recentSync(14), consentId: "cns_aa_primary", openedAt: "2016-07-18" },
    { id: A.icici, userId: U, name: "ICICI Bank Savings", institution: "ICICI Bank", type: "SAVINGS", group: "BANK", maskedNumber: "XXXX1937", balance: sim.balances[A.icici], currency: "INR", dataSourceId: DS.aa, status: "CONNECTED", lastSyncedAt: recentSync(14), consentId: "cns_aa_primary", openedAt: "2019-02-05" },
    { id: A.sbi, userId: U, name: "SBI Savings", institution: "State Bank of India", type: "SAVINGS", group: "BANK", maskedNumber: "XXXX0562", balance: sim.sbiFrozenBalance, currency: "INR", dataSourceId: DS.aa, status: "ERROR", lastSyncedAt: istInstant(sbiFreeze, 21, 4).toISOString(), consentId: "cns_aa_sbi", openedAt: "2012-06-11" },
    { id: A.hdfcCc, userId: U, name: "HDFC Regalia Gold", institution: "HDFC Bank", type: "CREDIT_CARD", group: "CREDIT_CARD", maskedNumber: "XXXX7710", balance: sim.balances[A.hdfcCc], creditLimit: R(500000), currency: "INR", dataSourceId: DS.cards, status: "CONNECTED", lastSyncedAt: recentSync(38), consentId: "cns_cards", openedAt: "2020-01-14" },
    { id: A.iciciCc, userId: U, name: "Amazon Pay ICICI", institution: "ICICI Bank", type: "CREDIT_CARD", group: "CREDIT_CARD", maskedNumber: "XXXX3304", balance: sim.balances[A.iciciCc], creditLimit: R(250000), currency: "INR", dataSourceId: DS.cards, status: "CONNECTED", lastSyncedAt: recentSync(38), consentId: "cns_cards", openedAt: "2021-03-22" },
    { id: A.zerodha, userId: U, name: "Zerodha · Equity", institution: "Zerodha", type: "BROKERAGE", group: "INVESTMENT", maskedNumber: "XX7K42", balance: 0, currency: "INR", dataSourceId: DS.broker, status: "CONNECTED", lastSyncedAt: recentSync(6), consentId: "cns_broker", openedAt: "2019-11-02" },
    { id: A.mf, userId: U, name: "Mutual Fund Folios", institution: "CAMS & KFintech", type: "MUTUAL_FUND", group: "INVESTMENT", balance: 0, currency: "INR", dataSourceId: DS.mf, status: "CONNECTED", lastSyncedAt: recentSync(260), consentId: "cns_mf", openedAt: "2020-06-10" },
  ];

  const holdings: Holding[] = [...sim.lots.entries()].map(([key, lots]) => {
    const [accountId, symbol] = key.split("|");
    return { id: `hld_${symbol.toLowerCase().replace(/[^a-z0-9]/g, "")}`, userId: U, accountId, symbol, lots: lots.sort((a, b) => a.date.localeCompare(b.date)), dataSourceId: accountId === A.mf ? DS.mf : DS.broker };
  });

  const gold = goldValuations(market, today);
  const crypto = cryptoValuations(sim.cryptoBuys, today);
  const assets: Asset[] = [
    { id: "ast_apartment", userId: U, name: "Apartment — Whitefield, Bengaluru", category: "REAL_ESTATE", institution: "Self-owned (2 BHK, 1,180 sq ft)", source: "MANUAL", dataSourceId: DS.manual, acquiredAt: "2023-03-20", purchaseValue: R(7200000),
      valuations: [["2023-03-20", 7200000], ["2023-09-30", 7350000], ["2024-03-31", 7580000], ["2024-09-30", 7820000], ["2025-03-31", 8010000], ["2025-09-30", 8240000], ["2026-03-31", 8450000]].filter(([d]) => (d as string) <= today).map(([date, v]) => ({ date: date as string, value: R(v as number) })),
      notes: "Valued manually from locality ₹/sq ft index. Rented out since May 2023.", lastUpdatedAt: "2026-03-31T10:00:00.000Z" },
    { id: "ast_epf", userId: U, name: "Employees' Provident Fund", category: "RETIREMENT", institution: "EPFO", source: "MANUAL", dataSourceId: DS.manual, acquiredAt: "2016-08-01", purchaseValue: R(310000), valuations: epfValuations(today), notes: "Updated from EPFO passbook.", lastUpdatedAt: istInstant(monthStart(today), 11).toISOString() },
    { id: "ast_ppf", userId: U, name: "Public Provident Fund", category: "RETIREMENT", institution: "State Bank of India", source: "MANUAL", dataSourceId: DS.manual, acquiredAt: "2017-04-10", purchaseValue: R(240000), valuations: ppfValuations(today, sim.ppfContribs), notes: "Interest credited annually on 31 March.", lastUpdatedAt: "2026-04-02T09:00:00.000Z" },
    { id: "ast_fd", userId: U, name: "ICICI Bank Fixed Deposit", category: "FIXED_DEPOSIT", institution: "ICICI Bank", source: "CONNECTED", dataSourceId: DS.aa, acquiredAt: "2024-06-14", purchaseValue: R(200000), valuations: fdValuations(today), notes: "3 years @ 7.10% p.a., quarterly compounding. Matures 14 Jun 2027.", lastUpdatedAt: recentSync(14) },
    { id: "ast_gold", userId: U, name: "Gold jewellery (22K, 64 g)", category: "GOLD", institution: "Physical — home locker", source: "MANUAL", dataSourceId: DS.manual, acquiredAt: "2019-11-01", purchaseValue: gold[0].value, valuations: gold, notes: "Valued at 22K reference price; making charges excluded.", lastUpdatedAt: istInstant(today, 9).toISOString() },
    { id: "ast_crypto", userId: U, name: "Bitcoin & Ether", category: "CRYPTO", institution: "CoinDCX", source: "MANUAL", dataSourceId: DS.manual, acquiredAt: "2021-11-10", purchaseValue: sim.cryptoBuys.reduce((s, b) => s + b.amount, 0), valuations: crypto, notes: "Balance entered manually. Crypto assets are unregulated in India.", lastUpdatedAt: istInstant(addDays(today, -3), 20).toISOString() },
    { id: "ast_car", userId: U, name: "Hyundai Creta SX (2022)", category: "VEHICLE", institution: "Personal vehicle", source: "MANUAL", dataSourceId: DS.manual, acquiredAt: "2022-08-08", purchaseValue: R(1440000),
      valuations: [["2022-08-08", 1440000], ["2023-08-01", 1230000], ["2024-08-01", 1100000], ["2025-08-01", 990000], ["2026-08-01", 920000]].filter(([d]) => (d as string) <= today).map(([date, v]) => ({ date: date as string, value: R(v as number) })),
      notes: "Estimated resale value.", lastUpdatedAt: "2026-08-01T10:00:00.000Z" },
    { id: "ast_cash", userId: U, name: "Cash in hand", category: "CASH_BANK", institution: "Wallet & home", source: "MANUAL", dataSourceId: DS.manual, acquiredAt: START, purchaseValue: R(10000), valuations: [{ date: START, value: R(10000) }, { date: "2024-01-01", value: R(15500) }, { date: addDays(today, -12), value: R(12400) }], lastUpdatedAt: istInstant(addDays(today, -12), 19).toISOString() },
  ];

  const liabilities: Liability[] = [
    { id: "lia_home", userId: U, name: "Home loan", type: "HOME_LOAN", institution: "HDFC Bank", source: "CONNECTED", dataSourceId: DS.aa, principal: HOME_LOAN.principal, interestRateBps: HOME_LOAN.rateBps, tenureMonths: HOME_LOAN.tenure, startDate: HOME_LOAN.start, emiDay: HOME_LOAN.emiDay, lastUpdatedAt: recentSync(14) },
    { id: "lia_car", userId: U, name: "Car loan", type: "VEHICLE_LOAN", institution: "ICICI Bank", source: "CONNECTED", dataSourceId: DS.aa, principal: CAR_LOAN.principal, interestRateBps: CAR_LOAN.rateBps, tenureMonths: CAR_LOAN.tenure, startDate: CAR_LOAN.start, emiDay: CAR_LOAN.emiDay, lastUpdatedAt: recentSync(14) },
    { id: "lia_bnpl", userId: U, name: "Pay-later balance", type: "BNPL", institution: "Simpl", source: "MANUAL", dataSourceId: DS.manual, principal: R(3240), interestRateBps: 0, tenureMonths: 1, startDate: addDays(today, -9), emiDay: 1, fixedOutstanding: R(3240), lastUpdatedAt: istInstant(addDays(today, -2), 20).toISOString() },
  ];

  const categories: Category[] = [
    ...SYSTEM_CATEGORIES,
    { id: "cat_family", userId: U, name: "Family support", kind: "EXPENSE", color: "#8b8f98" },
  ];

  return {
    version: STORE_VERSION,
    seededAt: nowIso,
    anchorDay: today,
    users: [{ id: U, email, name: "Aarav Mehta", passwordHash, createdAt: "2024-11-02T05:00:00.000Z", city: "Bengaluru" }],
    dataSources,
    accounts,
    transactions: sim.txns.sort((a, b) => b.postedAt.localeCompare(a.postedAt)),
    categories,
    holdings,
    assets,
    liabilities,
    consents,
    syncJobs: [],
    auditLogs: [],
    deletionRequests: [],
  };
}

