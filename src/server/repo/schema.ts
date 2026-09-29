import type {
  Account,
  Asset,
  AuditLog,
  Category,
  ConsentRecord,
  DataSource,
  DeletionRequest,
  Holding,
  ISODate,
  Liability,
  SyncJob,
  Transaction,
  User,
} from "@/server/domain/types";

/** Persisted state. Mirrors database/schema.sql table-for-table. */
export interface StoreData {
  version: number;
  seededAt: string;
  /** Market-data anchor date for the demo price simulation. */
  anchorDay: ISODate;
  users: User[];
  dataSources: DataSource[];
  accounts: Account[];
  transactions: Transaction[];
  categories: Category[];
  holdings: Holding[];
  assets: Asset[];
  liabilities: Liability[];
  consents: ConsentRecord[];
  syncJobs: SyncJob[];
  auditLogs: AuditLog[];
  deletionRequests: DeletionRequest[];
}

export const STORE_VERSION = 3;
