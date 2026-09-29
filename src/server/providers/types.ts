/**
 * Provider contracts. Real integrations (Account Aggregator FIU, broker APIs, RTA/MF
 * feeds, exchange-licensed market data) implement these; the rest of the system only
 * depends on the interfaces.
 */
import type {
  Account,
  ConsentRecord,
  DataMode,
  HoldingLot,
  ISODate,
  ProviderKind,
  Transaction,
  UnitPrice,
} from "@/server/domain/types";

/* ───────────── Financial data (accounts, transactions, holdings) ───────────── */

export type NormalizedTransaction = Omit<Transaction, "id" | "userId" | "accountId" | "dataSourceId">;

export interface NormalizedHolding {
  symbol: string;
  lots: HoldingLot[];
}

export interface SyncResult {
  balance: number;
  transactions: NormalizedTransaction[];
  holdings?: NormalizedHolding[];
}

export class ProviderError extends Error {
  constructor(
    message: string,
    public code: "CONSENT_EXPIRED" | "CONSENT_REVOKED" | "PROVIDER_UNAVAILABLE" | "NOT_CONFIGURED" | "RATE_LIMITED",
  ) {
    super(message);
  }
}

export interface FinancialDataProvider {
  readonly id: string;
  readonly name: string;
  readonly kind: ProviderKind;
  readonly mode: DataMode;
  /** Fetch fresh data for one account since the given instant. Must never receive credentials. */
  sync(account: Account, since: Date, consent: ConsentRecord | undefined): Promise<SyncResult>;
  /** Tell the upstream (e.g. AA) to revoke the consent artefact. */
  revoke(consent: ConsentRecord): Promise<void>;
}

/* ─────────────────────────────── Market data ───────────────────────────── */

export type MarketState = "PRE_OPEN" | "OPEN" | "CLOSED";

export interface Quote {
  symbol: string;
  price: UnitPrice;
  prevClose: UnitPrice;
  change: UnitPrice;
  changePct: number;
  asOf: string;
  mode: DataMode;
}

export interface PricePoint {
  date: ISODate;
  close: UnitPrice;
}

export interface MarketStatus {
  exchange: "NSE";
  state: MarketState;
  asOf: string;
  mode: DataMode;
  note: string;
}

export interface MarketDataProvider {
  readonly id: string;
  readonly mode: DataMode;
  getQuote(symbol: string, at?: Date): Quote;
  getHistoricalPrices(symbol: string, from: ISODate, to: ISODate): PricePoint[];
  /** Close on or before `date` (end-of-day valuation). */
  getCloseOn(symbol: string, date: ISODate): UnitPrice;
  getPortfolioValue(positions: { symbol: string; quantity: number }[], at?: Date): number;
  getMarketStatus(at?: Date): MarketStatus;
}
