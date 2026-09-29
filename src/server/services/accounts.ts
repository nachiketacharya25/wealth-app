import "server-only";
import { istDayKey } from "@/lib/dates";
import { audit } from "@/server/audit/audit";
import type { Account, SyncJob, Transaction } from "@/server/domain/types";
import { financialProvider } from "@/server/providers/registry";
import { ProviderError } from "@/server/providers/types";
import { NotFoundError, repo } from "@/server/repo/repository";
import { randomToken } from "@/server/security/crypto";
import { currentAssetValue, liabilityEmi, liabilityOutstandingOn, livePositions } from "./valuation";

export function accountsOverview(userId: string, now = new Date()) {
  const r = repo();
  const sources = new Map(r.dataSources().map((d) => [d.id, d]));
  const consents = new Map(r.listConsents(userId).map((c) => [c.id, c]));
  const positions = livePositions(userId, now);
  const jobs = r.listSyncJobs(userId);
  const today = istDayKey(now);

  const view = (a: Account) => {
    const consent = a.consentId ? consents.get(a.consentId) : undefined;
    const lastJob = jobs.filter((j) => j.accountId === a.id).at(-1);
    const holdingsValue = positions.filter((p) => p.accountId === a.id).reduce((s, p) => s + p.value, 0);
    return {
      id: a.id,
      name: a.name,
      institution: a.institution,
      type: a.type,
      group: a.group,
      maskedNumber: a.maskedNumber,
      value: a.group === "INVESTMENT" ? holdingsValue : a.balance,
      creditLimit: a.creditLimit,
      status: a.status,
      lastSyncedAt: a.lastSyncedAt,
      source: sources.get(a.dataSourceId),
      consent: consent && {
        id: consent.id,
        status: consent.status,
        expiresAt: consent.expiresAt,
        purpose: consent.purpose,
        providerName: consent.providerName,
      },
      lastJob: lastJob && { status: lastJob.status, error: lastJob.error, finishedAt: lastJob.finishedAt, recordsFetched: lastJob.recordsFetched },
    };
  };

  const accounts = r.listAccounts(userId).map(view);
  const loans = r.listLiabilities(userId).map((l) => ({
    id: l.id,
    name: `${l.institution} ${l.name}`,
    institution: l.institution,
    type: l.type,
    value: liabilityOutstandingOn(l, today),
    emi: liabilityEmi(l),
    source: sources.get(l.dataSourceId),
    lastSyncedAt: l.lastUpdatedAt,
  }));
  const other = r.listAssets(userId).map((a) => ({
    id: a.id,
    name: a.name,
    institution: a.institution,
    category: a.category,
    value: currentAssetValue(a),
    source: sources.get(a.dataSourceId),
    lastSyncedAt: a.lastUpdatedAt,
    manual: a.source === "MANUAL",
  }));
  return {
    groups: [
      { id: "BANK", label: "Bank accounts", accounts: accounts.filter((a) => a.group === "BANK") },
      { id: "CREDIT_CARD", label: "Credit cards", accounts: accounts.filter((a) => a.group === "CREDIT_CARD") },
      { id: "INVESTMENT", label: "Investments", accounts: accounts.filter((a) => a.group === "INVESTMENT") },
    ],
    loans,
    other,
    syncing: accounts.some((a) => a.status === "SYNCING"),
  };
}

/** Starts a sync job and returns immediately; the job completes in the background. */
export function startSync(userId: string, accountId: string): SyncJob {
  const r = repo();
  const account = r.getAccount(userId, accountId);
  if (!account) throw new NotFoundError("Account");
  const running = r.listSyncJobs(userId).find((j) => j.accountId === accountId && j.status === "RUNNING");
  if (running) return running;

  const job: SyncJob = { id: `job_${randomToken(9)}`, userId, accountId, status: "RUNNING", startedAt: new Date().toISOString() };
  r.upsertSyncJob(userId, job);
  const prevStatus = account.status;
  r.updateAccount(userId, accountId, { status: "SYNCING" });
  audit(userId, "sync.started", { target: accountId });

  void runSync(userId, account, job, prevStatus);
  return job;
}

async function runSync(userId: string, account: Account, job: SyncJob, prevStatus: Account["status"]) {
  const r = repo();
  const source = r.dataSources().find((d) => d.id === account.dataSourceId);
  const consent = r.listConsents(userId).find((c) => c.id === account.consentId);
  try {
    const provider = financialProvider(source?.providerId ?? "manual");
    const res = await provider.sync(account, new Date(account.lastSyncedAt), consent);
    const txns: Transaction[] = res.transactions.map((t) => ({
      ...t,
      id: `txn_s${randomToken(8)}`,
      userId,
      accountId: account.id,
      dataSourceId: account.dataSourceId,
    }));
    if (txns.length) r.addTransactions(userId, txns);

    // Card authorizations older than 24h settle on sync.
    let settled = 0;
    if (account.group === "CREDIT_CARD") {
      for (const t of r.listTransactions(userId)) {
        if (t.accountId === account.id && t.status === "PENDING" && Date.now() - Date.parse(t.postedAt) > 24 * 3600_000) {
          r.updateTransaction(userId, t.id, { status: "POSTED" });
          settled += t.direction === "DEBIT" ? t.amount : -t.amount;
        }
      }
    }
    const finished = new Date().toISOString();
    r.updateAccount(userId, account.id, { balance: res.balance + settled, status: "CONNECTED", lastSyncedAt: finished });
    r.upsertSyncJob(userId, { ...job, status: "SUCCEEDED", finishedAt: finished, recordsFetched: txns.length });
    audit(userId, "sync.completed", { actor: "system", target: account.id, metadata: { records: txns.length } });
  } catch (err) {
    const e = err as Error;
    const consentProblem = err instanceof ProviderError && (err.code === "CONSENT_EXPIRED" || err.code === "CONSENT_REVOKED");
    r.updateAccount(userId, account.id, { status: consentProblem ? "ERROR" : prevStatus === "SYNCING" ? "CONNECTED" : prevStatus });
    r.upsertSyncJob(userId, { ...job, status: "FAILED", finishedAt: new Date().toISOString(), error: e.message });
    audit(userId, "sync.failed", { actor: "system", target: account.id, metadata: { code: err instanceof ProviderError ? err.code : "UNKNOWN" } });
  }
}

export function syncAll(userId: string) {
  return repo()
    .listAccounts(userId)
    .filter((a) => a.status === "CONNECTED")
    .map((a) => startSync(userId, a.id));
}

export function renewConsent(userId: string, consentId: string) {
  const r = repo();
  const c = r.listConsents(userId).find((x) => x.id === consentId);
  if (!c) throw new NotFoundError("Consent");
  // Real AA flow: redirect to the AA app for approval; here the approval is simulated.
  const now = new Date();
  r.updateConsent(userId, consentId, {
    status: "ACTIVE",
    grantedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 365 * 86_400_000).toISOString(),
    revokedAt: undefined,
    artefactRef: `demo-consent-${randomToken(6)}`,
  });
  for (const id of c.accountIds) {
    if (r.getAccount(userId, id)) r.updateAccount(userId, id, { status: "CONNECTED" });
  }
  audit(userId, "consent.renewed", { target: consentId, metadata: { provider: c.providerId } });
  return c.accountIds.filter((id) => r.getAccount(userId, id)).map((id) => startSync(userId, id));
}

export async function revokeConsent(userId: string, consentId: string) {
  const r = repo();
  const c = r.listConsents(userId).find((x) => x.id === consentId);
  if (!c) throw new NotFoundError("Consent");
  try {
    await financialProvider(c.providerId).revoke(c);
  } catch {
    // Revocation is always honoured locally even if the upstream call fails; retried out-of-band.
  }
  r.updateConsent(userId, consentId, { status: "REVOKED", revokedAt: new Date().toISOString() });
  for (const id of c.accountIds) if (r.getAccount(userId, id)) r.updateAccount(userId, id, { status: "DISCONNECTED" });
  audit(userId, "consent.revoked", { target: consentId, metadata: { provider: c.providerId } });
}

export async function disconnectAccount(userId: string, accountId: string) {
  const r = repo();
  const a = r.getAccount(userId, accountId);
  if (!a) throw new NotFoundError("Account");
  const c = r.listConsents(userId).find((x) => x.id === a.consentId);
  if (c) {
    const remaining = c.accountIds.filter((id) => id !== accountId);
    if (!remaining.length && c.status === "ACTIVE") await revokeConsent(userId, c.id);
    else r.updateConsent(userId, c.id, { accountIds: remaining });
  }
  r.updateAccount(userId, accountId, { status: "DISCONNECTED" });
  audit(userId, "account.disconnected", { target: accountId });
}
