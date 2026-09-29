# Compliance & launch checklist

> Engineering scaffolding for regulatory readiness. **Not legal advice.** Every item
> marked ⚖️ needs sign-off from qualified Indian counsel against the regulations and
> circulars in force at launch.

## What the code already enforces

| Control | Where |
|---|---|
| Single source of truth for all legal/regulatory text; no placeholder registration numbers | `src/config/compliance.config.ts` |
| Regulated features (RESEARCH, ADVISORY, EXECUTION, DISTRIBUTION) need both a config flag **and** a valid matching registration | `src/server/compliance/gates.ts` |
| Assistant refuses advice-seeking questions while ADVISORY is closed; logs intent class only, never the question | `src/server/services/assistant.ts` |
| Insights are factual, each carries its calculation basis; no "you should" copy | `src/server/services/insights.ts` |
| DEMO data labelled everywhere; market provider refuses to claim LIVE without a licensed feed | `DemoBadge`, `providers/registry.ts` |
| Consent records (purpose, data types, accounts, expiry, artefact ref); revoke & renew | `ConsentRecord`, Settings → Consents |
| DPDP rights: export (JSON), erasure (scoped), retention periods published | `services/privacy.ts`, `/legal` |
| Tamper-evident audit trail (SHA-256 hash chain) | `server/audit/audit.ts` |
| Credentials never collected; account numbers masked; DB check constraint on masking | `database/schema.sql` |
| Methodology for every figure published | `/legal#methodology` |

## Before commercial launch

1. ⚖️ **Classify the service.** Confirm pure aggregation/analytics does not amount to investment advice or research under the SEBI (Investment Advisers) and (Research Analysts) Regulations, and review the copy of every analytic surface (concentration, insights) against that.
2. ⚖️ **Account Aggregator.** Register as an FIU with a licensed AA (RBI NBFC-AA Master Direction), implement ReBIT consent/FI APIs in `providers/financial/account-aggregator.ts`, and map purpose codes.
3. ⚖️ **Market data.** Execute a data-vendor/exchange agreement; implement `MarketDataProvider` with LIVE/DELAYED mode and required attributions.
4. ⚖️ **DPDP Act 2023 / DPDP Rules 2025.** Finalize the privacy notice (itemized, plain language, available in English and Eighth-Schedule languages as required), consent-manager integration if applicable, breach notification runbook (Board + affected users), processor DPAs, children's-data handling (block under-18 sign-ups or obtain verifiable parental consent), retention and erasure timelines.
5. ⚖️ **Terms of service, privacy policy, data-processing notice.** Replace `draft-0.1` versions in config; record per-user acceptance with version and timestamp.
6. **Grievance officer.** Appoint and publish name/contact in config; set up ticketing with SLA tracking.
7. **Entity details.** Populate `entityName`, `cin`, `registeredAddress` after incorporation.
8. **If ADVISORY/RESEARCH is ever pursued:** obtain registration, then build the separate compliance layer (risk profiling, suitability, investor charter, fee disclosures, record keeping, conflict-of-interest disclosures). Keep it isolated from the tracker, as the gates require.
9. **Security:** third-party pentest, CERT-In incident reporting timelines, KMS-managed keys, secrets rotation, backups with restore drills.
