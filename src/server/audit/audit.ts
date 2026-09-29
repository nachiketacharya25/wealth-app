import "server-only";
import type { AuditLog } from "@/server/domain/types";
import { repo } from "@/server/repo/repository";
import { randomToken, sha256 } from "@/server/security/crypto";

const GENESIS = "0".repeat(64);

function canonical(e: Omit<AuditLog, "hash">): string {
  return JSON.stringify([e.id, e.userId, e.actor, e.action, e.target ?? null, e.metadata ?? null, e.at, e.prevHash]);
}

/**
 * Append-only, hash-chained audit trail. Each entry commits to its predecessor, so any
 * edit or deletion in the middle of the chain is detectable by verifyAuditChain().
 * Never put secrets, full account numbers or free-text PII into metadata.
 */
export function audit(
  userId: string,
  action: string,
  opts: { target?: string; actor?: AuditLog["actor"]; metadata?: AuditLog["metadata"] } = {},
): AuditLog {
  const r = repo();
  const prev = r.listAudit(userId).at(-1);
  const base: Omit<AuditLog, "hash"> = {
    id: `aud_${randomToken(9)}`,
    userId,
    actor: opts.actor ?? "user",
    action,
    target: opts.target,
    metadata: opts.metadata,
    at: new Date().toISOString(),
    prevHash: prev?.hash ?? GENESIS,
  };
  const entry: AuditLog = { ...base, hash: sha256(canonical(base)) };
  r.appendAuditRaw(entry);
  return entry;
}

export function verifyAuditChain(entries: AuditLog[]): { valid: boolean; brokenAt?: string } {
  let prev = GENESIS;
  for (const e of entries) {
    const { hash, ...rest } = e;
    if (e.prevHash !== prev || sha256(canonical(rest)) !== hash) return { valid: false, brokenAt: e.id };
    prev = hash;
  }
  return { valid: true };
}
