/**
 * Canonical, provider-agnostic schema. Every provider normalizes into these shapes;
 * the frontend only ever sees these (or view models derived from them).
 *
 * Money convention: `Money` is an integer number of paise (₹1 = 100 paise).
 * Unit prices / NAVs are `UnitPrice` in paise and may carry fractional paise.
 */

export type Money = number;
export type UnitPrice = number;
export type ISODate = string; // YYYY-MM-DD
export type ISODateTime = string; // full ISO-8601

/** Where a figure came from, and whether it is real. Never present DEMO as LIVE. */
export type DataMode = "LIVE" | "DELAYED" | "DEMO";

export type ProviderKind =
  | "ACCOUNT_AGGREGATOR"
  | "BANK"
  | "UPI"
  | "CREDIT_CARD"
  | "DEBIT_CARD"
  | "BROKER"
  | "MUTUAL_FUND"
  | "MANUAL";

export interface DataSource {
  id: string;
  providerId: string;
  name: string;
  kind: ProviderKind;
  mode: DataMode;
  /** Legal/attribution text shown next to data from this source. */
  attribution: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: ISODateTime;
  city: string;
}

export interface Session {
  id: string;
  userId: string;
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
}

/* ─────────────────────────── Accounts ─────────────────────────── */

export type AccountType =
  | "SAVINGS"
  | "CURRENT"
  | "CREDIT_CARD"
  | "BROKERAGE"
  | "MUTUAL_FUND"
  | "CASH"
  | "LOAN"
  | "OTHER";

export type AccountGroup = "BANK" | "CREDIT_CARD" | "INVESTMENT" | "LOAN" | "OTHER";

export type ConnectionStatus = "CONNECTED" | "SYNCING" | "ERROR" | "DISCONNECTED" | "MANUAL";

export interface Account {
  id: string;
  userId: string;
  name: string;
  institution: string;
  type: AccountType;
  group: AccountGroup;
  /** Always masked at ingestion — the full number is never stored. */
  maskedNumber?: string;
  /** Bank: available balance. Credit card: outstanding amount owed (positive). */
  balance: Money;
  creditLimit?: Money;
  currency: "INR";
  dataSourceId: string;
  status: ConnectionStatus;
  lastSyncedAt: ISODateTime;
  consentId?: string;
  openedAt: ISODate;
}

/* ───────────────────────── Transactions ───────────────────────── */

export type PaymentMethod =
  | "UPI"
  | "CREDIT_CARD"
  | "DEBIT_CARD"
  | "BANK_TRANSFER"
  | "CASH"
  | "INVESTMENT"
  | "AUTO_DEBIT";

export type TransactionType =
  | "INCOME"
  | "EXPENSE"
  | "TRANSFER"
  | "INVESTMENT"
  | "WITHDRAWAL"
  | "REFUND"
  | "EMI"
  | "INTEREST"
  | "DIVIDEND";

export type TransactionStatus = "POSTED" | "PENDING" | "FAILED" | "REVERSED";

export type Direction = "DEBIT" | "CREDIT";

export interface Transaction {
  id: string;
  userId: string;
  accountId: string;
  postedAt: ISODateTime;
  /** Always positive; `direction` carries the sign. */
  amount: Money;
  direction: Direction;
  type: TransactionType;
  method: PaymentMethod;
  merchant: string;
  categoryId: string;
  referenceId?: string;
  notes?: string;
  status: TransactionStatus;
  dataSourceId: string;
  /** Recognized recurring series (subscriptions, EMIs, SIPs, salary). */
  recurringKey?: string;
}

export type CategoryKind = "EXPENSE" | "INCOME" | "TRANSFER";

export interface Category {
  id: string;
  userId: string | null; // null = system category
  name: string;
  kind: CategoryKind;
  color: string;
}

/* ────────────────────────── Investments ───────────────────────── */

export type InstrumentClass = "EQUITY" | "ETF" | "MUTUAL_FUND";

export interface Instrument {
  symbol: string;
  name: string;
  exchange: "NSE" | "BSE" | "AMFI";
  isin?: string;
  assetClass: InstrumentClass;
  sector: string;
}

export interface HoldingLot {
  date: ISODate;
  quantity: number;
  price: UnitPrice;
}

export interface Holding {
  id: string;
  userId: string;
  accountId: string;
  symbol: string;
  lots: HoldingLot[];
  dataSourceId: string;
}

/* ─────────────────────── Assets & liabilities ─────────────────── */

export type AssetCategory =
  | "CASH_BANK"
  | "FIXED_DEPOSIT"
  | "EQUITY"
  | "ETF"
  | "MUTUAL_FUND"
  | "BOND"
  | "GOLD"
  | "CRYPTO"
  | "RETIREMENT"
  | "REAL_ESTATE"
  | "VEHICLE"
  | "OTHER";

export interface Valuation {
  date: ISODate;
  value: Money;
}

/** A stored asset (manual, or connected non-account asset such as an FD). */
export interface Asset {
  id: string;
  userId: string;
  name: string;
  category: AssetCategory;
  institution: string;
  source: "CONNECTED" | "MANUAL";
  dataSourceId: string;
  acquiredAt: ISODate;
  purchaseValue: Money;
  /** Point-in-time valuations; linearly interpolated for history. Last entry = current value. */
  valuations: Valuation[];
  notes?: string;
  lastUpdatedAt: ISODateTime;
}

export type LiabilityType =
  | "CREDIT_CARD"
  | "HOME_LOAN"
  | "PERSONAL_LOAN"
  | "EDUCATION_LOAN"
  | "VEHICLE_LOAN"
  | "BNPL"
  | "OTHER";

export interface Liability {
  id: string;
  userId: string;
  name: string;
  type: Exclude<LiabilityType, "CREDIT_CARD">; // cards are derived from card accounts
  institution: string;
  source: "CONNECTED" | "MANUAL";
  dataSourceId: string;
  principal: Money;
  /** Annual rate in basis points (8.50% → 850). */
  interestRateBps: number;
  tenureMonths: number;
  startDate: ISODate;
  /** Day of month the EMI is debited. */
  emiDay: number;
  /** For non-amortizing debts (BNPL/other): fixed outstanding. */
  fixedOutstanding?: Money;
  accountId?: string;
  lastUpdatedAt: ISODateTime;
}

/* ─────────────────────────── History ──────────────────────────── */

export interface NetWorthSnapshot {
  at: ISODateTime;
  assets: Money;
  liabilities: Money;
  netWorth: Money;
  byCategory: Partial<Record<AssetCategory, Money>>;
}

/* ─────────────────────── Consent, sync, audit ─────────────────── */

export type ConsentStatus = "ACTIVE" | "PAUSED" | "REVOKED" | "EXPIRED";

export interface ConsentRecord {
  id: string;
  userId: string;
  providerId: string;
  providerName: string;
  purpose: string;
  dataTypes: string[];
  accountIds: string[];
  status: ConsentStatus;
  grantedAt: ISODateTime;
  expiresAt: ISODateTime;
  revokedAt?: ISODateTime;
  fetchFrequency: string;
  /** Opaque reference to the AA consent artefact / provider consent handle. */
  artefactRef: string;
}

export type SyncStatus = "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED";

export interface SyncJob {
  id: string;
  userId: string;
  accountId: string;
  status: SyncStatus;
  startedAt: ISODateTime;
  finishedAt?: ISODateTime;
  recordsFetched?: number;
  error?: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  actor: "user" | "system";
  action: string;
  target?: string;
  metadata?: Record<string, string | number | boolean | null>;
  at: ISODateTime;
  /** Hash chain (sha256(prevHash + canonical entry)) makes tampering detectable. */
  prevHash: string;
  hash: string;
}

export interface DeletionRequest {
  id: string;
  userId: string;
  requestedAt: ISODateTime;
  scope: "ALL" | "TRANSACTIONS" | "MANUAL_ASSETS";
  status: "RECEIVED" | "PROCESSING" | "COMPLETED";
}
