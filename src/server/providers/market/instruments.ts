import type { Instrument } from "@/server/domain/types";

/**
 * Instrument master (subset). In production this comes from the exchange/AMFI master
 * files. `ref` is the DEMO reference price in rupees at the dataset anchor date;
 * `mu`/`vol` drive the simulated series. None of these are live prices.
 */
export interface InstrumentSpec extends Instrument {
  ref: number;
  mu: number;
  vol: number;
  /** Approx. dividend yield used to simulate dividend credits (equities only). */
  divYield?: number;
  divMonths?: number[];
}

export const INSTRUMENTS: InstrumentSpec[] = [
  { symbol: "RELIANCE", name: "Reliance Industries", exchange: "NSE", isin: "INE002A01018", assetClass: "EQUITY", sector: "Energy", ref: 1412.6, mu: 0.1, vol: 0.24, divYield: 0.004, divMonths: [8] },
  { symbol: "TCS", name: "Tata Consultancy Services", exchange: "NSE", isin: "INE467B01029", assetClass: "EQUITY", sector: "Information Technology", ref: 3118.4, mu: 0.03, vol: 0.22, divYield: 0.035, divMonths: [1, 4, 7, 10] },
  { symbol: "HDFCBANK", name: "HDFC Bank", exchange: "NSE", isin: "INE040A01034", assetClass: "EQUITY", sector: "Financials", ref: 968.35, mu: 0.08, vol: 0.2, divYield: 0.011, divMonths: [6] },
  { symbol: "INFY", name: "Infosys", exchange: "NSE", isin: "INE009A01021", assetClass: "EQUITY", sector: "Information Technology", ref: 1518.9, mu: 0.05, vol: 0.25, divYield: 0.028, divMonths: [6, 10] },
  { symbol: "ICICIBANK", name: "ICICI Bank", exchange: "NSE", isin: "INE090A01021", assetClass: "EQUITY", sector: "Financials", ref: 1402.15, mu: 0.19, vol: 0.22, divYield: 0.008, divMonths: [8] },
  { symbol: "ITC", name: "ITC", exchange: "NSE", isin: "INE154A01025", assetClass: "EQUITY", sector: "FMCG", ref: 407.85, mu: 0.08, vol: 0.2, divYield: 0.035, divMonths: [2, 6] },
  { symbol: "LT", name: "Larsen & Toubro", exchange: "NSE", isin: "INE018A01030", assetClass: "EQUITY", sector: "Industrials", ref: 3642.7, mu: 0.17, vol: 0.24, divYield: 0.009, divMonths: [7] },
  { symbol: "BHARTIARTL", name: "Bharti Airtel", exchange: "NSE", isin: "INE397D01024", assetClass: "EQUITY", sector: "Telecom", ref: 1914.25, mu: 0.27, vol: 0.22, divYield: 0.005, divMonths: [8] },
  { symbol: "TITAN", name: "Titan Company", exchange: "NSE", isin: "INE280A01028", assetClass: "EQUITY", sector: "Consumer Discretionary", ref: 3538.4, mu: 0.13, vol: 0.25, divYield: 0.003, divMonths: [7] },
  { symbol: "ASIANPAINT", name: "Asian Paints", exchange: "NSE", isin: "INE021A01026", assetClass: "EQUITY", sector: "Consumer Discretionary", ref: 2408.1, mu: -0.02, vol: 0.22, divYield: 0.009, divMonths: [6, 11] },
  { symbol: "SUNPHARMA", name: "Sun Pharmaceutical", exchange: "NSE", isin: "INE044A01036", assetClass: "EQUITY", sector: "Healthcare", ref: 1688.55, mu: 0.22, vol: 0.22, divYield: 0.008, divMonths: [8] },
  { symbol: "NIFTYBEES", name: "Nippon India ETF Nifty 50 BeES", exchange: "NSE", assetClass: "ETF", sector: "Index — Nifty 50", ref: 279.42, mu: 0.12, vol: 0.15 },
  { symbol: "GOLDBEES", name: "Nippon India ETF Gold BeES", exchange: "NSE", assetClass: "ETF", sector: "Gold", ref: 96.38, mu: 0.17, vol: 0.14 },
  { symbol: "MON100", name: "Motilal Oswal Nasdaq 100 ETF", exchange: "NSE", assetClass: "ETF", sector: "International Equity", ref: 198.6, mu: 0.16, vol: 0.22 },
  { symbol: "PPFAS-FLEXI", name: "Parag Parikh Flexi Cap Fund — Direct Growth", exchange: "AMFI", assetClass: "MUTUAL_FUND", sector: "Flexi Cap", ref: 91.3742, mu: 0.17, vol: 0.13 },
  { symbol: "UTI-NIFTY50", name: "UTI Nifty 50 Index Fund — Direct Growth", exchange: "AMFI", assetClass: "MUTUAL_FUND", sector: "Index — Nifty 50", ref: 172.8044, mu: 0.12, vol: 0.145 },
  { symbol: "NIPPON-SMALL", name: "Nippon India Small Cap Fund — Direct Growth", exchange: "AMFI", assetClass: "MUTUAL_FUND", sector: "Small Cap", ref: 176.2031, mu: 0.21, vol: 0.2 },
  { symbol: "HDFC-MIDCAP", name: "HDFC Mid Cap Fund — Direct Growth", exchange: "AMFI", assetClass: "MUTUAL_FUND", sector: "Mid Cap", ref: 212.4518, mu: 0.2, vol: 0.17 },
];

export const INSTRUMENT_MAP = new Map(INSTRUMENTS.map((i) => [i.symbol, i]));

export function instrument(symbol: string): InstrumentSpec {
  const i = INSTRUMENT_MAP.get(symbol);
  if (!i) throw new Error(`Unknown instrument ${symbol}`);
  return i;
}

/** Rupees per gram of 24K gold implied by GOLDBEES (≈ 0.01 g/unit incl. tracking). */
export const GOLD_GRAM_PER_GOLDBEES = 124;
