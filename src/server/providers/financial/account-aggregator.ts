import "server-only";
import type { Account, ConsentRecord } from "@/server/domain/types";
import { ProviderError, type FinancialDataProvider, type SyncResult } from "../types";

/**
 * Account Aggregator (RBI NBFC-AA framework) adapter — integration slot.
 *
 * Production flow (as a Financial Information User, via a licensed AA):
 *   1. POST /Consent            → user approves in the AA app; we store only the consent handle
 *   2. Consent notification      → mark ConsentRecord ACTIVE with artefact reference
 *   3. POST /FI/request          → session for the consented date range (key exchange per ReBIT spec)
 *   4. GET  /FI/fetch            → decrypt FI data, normalize to Transaction/Account
 *   5. Revocation / expiry       → stop fetching; honour data-retention settings
 *
 * The adapter never sees bank credentials, OTPs or PINs — the AA handles user auth.
 * Not implemented in this build: requires an FIU agreement with a licensed AA.
 */
export class AccountAggregatorProvider implements FinancialDataProvider {
  readonly id = "aa";
  readonly name = "Account Aggregator";
  readonly kind = "ACCOUNT_AGGREGATOR" as const;
  readonly mode = "LIVE" as const;

  async sync(_account: Account, _since: Date, _consent?: ConsentRecord): Promise<SyncResult> {
    throw new ProviderError("Account Aggregator integration is not configured for this deployment.", "NOT_CONFIGURED");
  }

  async revoke(_consent: ConsentRecord): Promise<void> {
    throw new ProviderError("Account Aggregator integration is not configured for this deployment.", "NOT_CONFIGURED");
  }
}
