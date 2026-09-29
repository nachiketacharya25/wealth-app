import "server-only";
import { complianceConfig } from "@/config/compliance.config";
import { audit, verifyAuditChain } from "@/server/audit/audit";
import type { DeletionRequest } from "@/server/domain/types";
import { repo } from "@/server/repo/repository";
import { randomToken } from "@/server/security/crypto";

/** DPDP right of access: a complete, machine-readable export of the user's data. */
export function exportUserData(userId: string) {
  const r = repo();
  const user = r.getUser(userId);
  audit(userId, "privacy.export");
  return {
    exportedAt: new Date().toISOString(),
    format: "meridian-export/v1",
    notice: "Contains all personal and financial data Meridian holds about you. Credentials are never stored and therefore not included.",
    user: user && { id: user.id, email: user.email, name: user.name, city: user.city, createdAt: user.createdAt },
    accounts: r.listAccounts(userId),
    transactions: r.listTransactions(userId),
    holdings: r.listHoldings(userId),
    assets: r.listAssets(userId),
    liabilities: r.listLiabilities(userId),
    categories: r.listCategories(userId).filter((c) => c.userId === userId),
    consents: r.listConsents(userId),
    syncJobs: r.listSyncJobs(userId),
    auditLog: r.listAudit(userId),
    deletionRequests: r.listDeletionRequests(userId),
    dataSources: r.dataSources(),
  };
}

/**
 * DPDP right of erasure. In production this enqueues a verified, time-bound job that
 * also notifies processors; the demo executes immediately. Consent records and the
 * audit trail are retained (as evidence of consent/withdrawal) per the retention policy.
 */
export function requestDeletion(userId: string, scope: DeletionRequest["scope"]) {
  const r = repo();
  const req: DeletionRequest = { id: `del_${randomToken(8)}`, userId, requestedAt: new Date().toISOString(), scope, status: "RECEIVED" };
  r.addDeletionRequest(userId, req);
  audit(userId, "privacy.deletion_requested", { target: req.id, metadata: { scope } });
  r.purgeUserData(userId, scope);
  req.status = "COMPLETED";
  audit(userId, "privacy.deletion_completed", { actor: "system", target: req.id, metadata: { scope } });
  return req;
}

export function auditTrail(userId: string) {
  const entries = repo().listAudit(userId);
  return {
    entries: [...entries].reverse().slice(0, 300),
    integrity: verifyAuditChain(entries),
    retentionMonths: complianceConfig.dataRetention.auditLogMonths,
  };
}
