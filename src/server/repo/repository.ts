import "server-only";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import type {
  Account,
  Asset,
  AuditLog,
  Category,
  ConsentRecord,
  DataSource,
  DeletionRequest,
  Holding,
  Liability,
  SyncJob,
  Transaction,
  User,
} from "@/server/domain/types";
import { buildSeed } from "@/server/seed/seed";
import { decrypt, encrypt, hashPassword } from "@/server/security/crypto";
import { STORE_VERSION, type StoreData } from "./schema";

/**
 * Repository contract. Every read/write is scoped by userId — the data layer itself
 * refuses cross-user access, independent of route-level checks (defence in depth).
 *
 * MemoryRepository is the MVP implementation (encrypted JSON snapshot on disk).
 * A PostgresRepository implementing the same interface maps 1:1 onto database/schema.sql.
 */
export interface Repository {
  /** Monotonic revision; bumps on every write (used to invalidate computed caches). */
  readonly rev: number;
  readonly anchorDay: string;

  findUserByEmail(email: string): User | undefined;
  getUser(userId: string): User | undefined;

  dataSources(): DataSource[];

  listAccounts(userId: string): Account[];
  getAccount(userId: string, id: string): Account | undefined;
  updateAccount(userId: string, id: string, patch: Partial<Account>): Account;

  listTransactions(userId: string): Transaction[];
  getTransaction(userId: string, id: string): Transaction | undefined;
  addTransactions(userId: string, txns: Transaction[]): void;
  updateTransaction(userId: string, id: string, patch: Pick<Partial<Transaction>, "categoryId" | "notes" | "status">): Transaction;

  listCategories(userId: string): Category[];
  addCategory(userId: string, c: Omit<Category, "userId">): Category;

  listHoldings(userId: string): Holding[];

  listAssets(userId: string): Asset[];
  addAsset(userId: string, a: Asset): Asset;
  updateAsset(userId: string, id: string, patch: Partial<Asset>): Asset;
  deleteAsset(userId: string, id: string): void;

  listLiabilities(userId: string): Liability[];
  addLiability(userId: string, l: Liability): Liability;
  deleteLiability(userId: string, id: string): void;

  listConsents(userId: string): ConsentRecord[];
  updateConsent(userId: string, id: string, patch: Partial<ConsentRecord>): ConsentRecord;

  listSyncJobs(userId: string): SyncJob[];
  upsertSyncJob(userId: string, job: SyncJob): void;

  listAudit(userId: string): AuditLog[];
  appendAuditRaw(entry: AuditLog): void;

  listDeletionRequests(userId: string): DeletionRequest[];
  addDeletionRequest(userId: string, r: DeletionRequest): void;
  purgeUserData(userId: string, scope: DeletionRequest["scope"]): void;

  resetDemo(): void;
}

export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found`);
  }
}

const DATA_DIR = path.join(process.cwd(), ".data");
const SNAPSHOT = path.join(DATA_DIR, "store.enc");

class MemoryRepository implements Repository {
  rev = 1;
  private data: StoreData;
  private writeTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.data = this.load() ?? this.seed();
  }

  get anchorDay() {
    return this.data.anchorDay;
  }

  /* ───────────── persistence ───────────── */

  private seed(): StoreData {
    const email = process.env.DEMO_USER_EMAIL ?? "aarav@meridian.demo";
    const password = process.env.DEMO_USER_PASSWORD ?? "meridian-demo";
    const data = buildSeed(new Date(), hashPassword(password), email);
    this.data = data;
    this.flush();
    return data;
  }

  private load(): StoreData | null {
    try {
      if (!existsSync(SNAPSHOT)) return null;
      const parsed = JSON.parse(decrypt(readFileSync(SNAPSHOT))) as StoreData;
      if (parsed.version !== STORE_VERSION) return null;
      return parsed;
    } catch (err) {
      console.warn("[repo] snapshot unreadable, reseeding:", (err as Error).message);
      return null;
    }
  }

  private flush() {
    mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
    const tmp = SNAPSHOT + ".tmp";
    writeFileSync(tmp, encrypt(JSON.stringify(this.data)), { mode: 0o600 });
    renameSync(tmp, SNAPSHOT);
  }

  private touch() {
    this.rev++;
    if (this.writeTimer) clearTimeout(this.writeTimer);
    this.writeTimer = setTimeout(() => this.flush(), 400);
  }

  /* ───────────── users ───────────── */

  findUserByEmail(email: string) {
    return this.data.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  }
  getUser(userId: string) {
    return this.data.users.find((u) => u.id === userId);
  }
  dataSources() {
    return this.data.dataSources;
  }

  /* ───────────── accounts ───────────── */

  listAccounts(userId: string) {
    return this.data.accounts.filter((a) => a.userId === userId);
  }
  getAccount(userId: string, id: string) {
    return this.data.accounts.find((a) => a.userId === userId && a.id === id);
  }
  updateAccount(userId: string, id: string, patch: Partial<Account>) {
    const a = this.getAccount(userId, id);
    if (!a) throw new NotFoundError("Account");
    Object.assign(a, patch, { id: a.id, userId: a.userId });
    this.touch();
    return a;
  }

  /* ───────────── transactions ───────────── */

  listTransactions(userId: string) {
    return this.data.transactions.filter((t) => t.userId === userId);
  }
  getTransaction(userId: string, id: string) {
    return this.data.transactions.find((t) => t.userId === userId && t.id === id);
  }
  addTransactions(userId: string, txns: Transaction[]) {
    for (const t of txns) if (t.userId !== userId) throw new Error("Cross-user write rejected");
    this.data.transactions.push(...txns);
    this.data.transactions.sort((a, b) => b.postedAt.localeCompare(a.postedAt));
    this.touch();
  }
  updateTransaction(userId: string, id: string, patch: Pick<Partial<Transaction>, "categoryId" | "notes" | "status">) {
    const t = this.getTransaction(userId, id);
    if (!t) throw new NotFoundError("Transaction");
    if (patch.categoryId !== undefined) t.categoryId = patch.categoryId;
    if (patch.notes !== undefined) t.notes = patch.notes;
    if (patch.status !== undefined) t.status = patch.status;
    this.touch();
    return t;
  }

  /* ───────────── categories ───────────── */

  listCategories(userId: string) {
    return this.data.categories.filter((c) => c.userId === null || c.userId === userId);
  }
  addCategory(userId: string, c: Omit<Category, "userId">) {
    const cat = { ...c, userId };
    this.data.categories.push(cat);
    this.touch();
    return cat;
  }

  /* ───────────── holdings / assets / liabilities ───────────── */

  listHoldings(userId: string) {
    return this.data.holdings.filter((h) => h.userId === userId);
  }
  listAssets(userId: string) {
    return this.data.assets.filter((a) => a.userId === userId);
  }
  addAsset(userId: string, a: Asset) {
    if (a.userId !== userId) throw new Error("Cross-user write rejected");
    this.data.assets.push(a);
    this.touch();
    return a;
  }
  updateAsset(userId: string, id: string, patch: Partial<Asset>) {
    const a = this.data.assets.find((x) => x.userId === userId && x.id === id);
    if (!a) throw new NotFoundError("Asset");
    Object.assign(a, patch, { id: a.id, userId: a.userId });
    this.touch();
    return a;
  }
  deleteAsset(userId: string, id: string) {
    const before = this.data.assets.length;
    this.data.assets = this.data.assets.filter((a) => !(a.userId === userId && a.id === id));
    if (this.data.assets.length === before) throw new NotFoundError("Asset");
    this.touch();
  }
  listLiabilities(userId: string) {
    return this.data.liabilities.filter((l) => l.userId === userId);
  }
  addLiability(userId: string, l: Liability) {
    if (l.userId !== userId) throw new Error("Cross-user write rejected");
    this.data.liabilities.push(l);
    this.touch();
    return l;
  }
  deleteLiability(userId: string, id: string) {
    const before = this.data.liabilities.length;
    this.data.liabilities = this.data.liabilities.filter((l) => !(l.userId === userId && l.id === id));
    if (this.data.liabilities.length === before) throw new NotFoundError("Liability");
    this.touch();
  }

  /* ───────────── consent / sync / audit / privacy ───────────── */

  listConsents(userId: string) {
    return this.data.consents.filter((c) => c.userId === userId);
  }
  updateConsent(userId: string, id: string, patch: Partial<ConsentRecord>) {
    const c = this.data.consents.find((x) => x.userId === userId && x.id === id);
    if (!c) throw new NotFoundError("Consent");
    Object.assign(c, patch, { id: c.id, userId: c.userId });
    this.touch();
    return c;
  }
  listSyncJobs(userId: string) {
    return this.data.syncJobs.filter((j) => j.userId === userId);
  }
  upsertSyncJob(userId: string, job: SyncJob) {
    if (job.userId !== userId) throw new Error("Cross-user write rejected");
    const i = this.data.syncJobs.findIndex((j) => j.id === job.id);
    if (i >= 0) this.data.syncJobs[i] = job;
    else this.data.syncJobs.push(job);
    // Keep the most recent 200 jobs per user.
    const mine = this.data.syncJobs.filter((j) => j.userId === userId);
    if (mine.length > 200) {
      const drop = new Set(mine.slice(0, mine.length - 200).map((j) => j.id));
      this.data.syncJobs = this.data.syncJobs.filter((j) => !drop.has(j.id));
    }
    this.touch();
  }
  listAudit(userId: string) {
    return this.data.auditLogs.filter((a) => a.userId === userId);
  }
  appendAuditRaw(entry: AuditLog) {
    this.data.auditLogs.push(entry);
    this.touch();
  }
  listDeletionRequests(userId: string) {
    return this.data.deletionRequests.filter((r) => r.userId === userId);
  }
  addDeletionRequest(userId: string, r: DeletionRequest) {
    if (r.userId !== userId) throw new Error("Cross-user write rejected");
    this.data.deletionRequests.push(r);
    this.touch();
  }
  purgeUserData(userId: string, scope: DeletionRequest["scope"]) {
    const d = this.data;
    if (scope === "MANUAL_ASSETS" || scope === "ALL") d.assets = d.assets.filter((a) => a.userId !== userId || (scope !== "ALL" && a.source !== "MANUAL"));
    if (scope === "TRANSACTIONS" || scope === "ALL") d.transactions = d.transactions.filter((t) => t.userId !== userId);
    if (scope === "ALL") {
      d.accounts = d.accounts.filter((a) => a.userId !== userId);
      d.holdings = d.holdings.filter((h) => h.userId !== userId);
      d.liabilities = d.liabilities.filter((l) => l.userId !== userId);
      d.syncJobs = d.syncJobs.filter((j) => j.userId !== userId);
      d.categories = d.categories.filter((c) => c.userId !== userId);
      // Consent records are retained as REVOKED (proof of consent withdrawal); audit log retained per retention policy.
      for (const c of d.consents) if (c.userId === userId && c.status === "ACTIVE") Object.assign(c, { status: "REVOKED", revokedAt: new Date().toISOString() });
    }
    this.touch();
  }

  resetDemo() {
    this.data = this.seed();
    this.touch();
  }
}

const g = globalThis as unknown as { __meridianRepo?: MemoryRepository };

export function repo(): Repository {
  return (g.__meridianRepo ??= new MemoryRepository());
}
