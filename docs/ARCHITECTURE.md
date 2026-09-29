# Meridian — Architecture & Implementation Plan

> Working name: **Meridian** (personal wealth command center, India-first).
> This document is the §43 "analyze before coding" deliverable. It is an engineering
> plan, **not** legal advice or a compliance certification.

---

## 1. Specification analysis

The product is a **wealth aggregation, tracking, analytics and visualization platform**.
Everything shipped in the MVP answers *"what is"* questions about the user's own data
(net worth, allocation, P&L, spending). Nothing tells the user *what to do*.

MVP boundaries:

| In scope (MVP) | Deferred behind gates / integrations |
|---|---|
| Net worth, assets, liabilities, holdings, P&L, XIRR/CAGR | Personalized investment advice |
| Transactions (bank/UPI/cards/cash), filtering, NL search | Research reports / stock recommendations |
| Spending analytics, recurring detection, anomalies | Order execution / broker trading |
| Account/provider management, sync states, consent records | MF distribution / commissions |
| Compliance config, disclosures, audit log, data export/deletion | Live AA (Account Aggregator) FIU integration |
| Data-grounded assistant (deterministic, cites data) | LLM-backed assistant (gated, opt-in) |

## 2. Regulatory-sensitive functionality

| Function | Why sensitive | Treatment |
|---|---|---|
| Portfolio analytics (XIRR, concentration, allocation) | Could drift into "advice" if framed as recommendation | Factual only; methodology page; `EDUCATION` labels; no "you should" copy |
| AI assistant | Could generate personalized advice or hallucinate numbers | Answers only from user data, cites records, refuses advice intents; `ADVISORY` gate off |
| Market data display | Exchange/vendor licensing, real-time vs delayed | `MarketDataProvider` carries `mode: LIVE \| DELAYED \| DEMO`; UI badge everywhere |
| Account aggregation | RBI NBFC-AA framework, consent artefacts | Provider abstraction w/ `ConsentRecord`; AA implementation slot; never store credentials |
| Personal financial data | DPDP Act 2023 + DPDP Rules 2025 | Consent manager, purpose tags, export, deletion, retention, audit log, encryption at rest |
| Debt insights | Could be read as credit advice | Show facts (rate, tenure, schedule); no auto-recommendations |
| Branding/claims | Misleading regulatory claims | `ComplianceConfig` drives all entity/registration text; empty → honest "not registered" state |

## 3. System architecture

```
Browser (React 19, Next.js App Router, client components for interactivity)
   │  fetch /api/v1/*  (httpOnly session cookie, same-origin)
   ▼
Next.js Route Handlers  ── src/app/api/v1/**           (transport: auth, validation (zod), rate-limit)
   │
   ▼
Services  ── src/server/services/**                     (use-cases: networth, portfolio, transactions,
   │                                                     analytics, sync, assistant, privacy)
   ├── Finance engine  ── src/server/finance/**         (pure functions: XIRR, CAGR, P&L, amortization,
   │                                                     cash-flow, recurring detection) — unit tested
   ├── Providers ── src/server/providers/**             (FinancialDataProvider, MarketDataProvider;
   │                                                     mock impls today, AA/broker impls later)
   ├── Repository ── src/server/repo/**                 (Repository interface; MemoryRepository w/
   │                                                     AES-256-GCM encrypted snapshot; Postgres schema
   │                                                     in database/schema.sql)
   ├── Compliance ── src/server/compliance/**           (ComplianceConfig, FeatureGates)
   ├── Security  ── src/server/security/**              (sessions, password hashing, rate limit, headers)
   └── Audit     ── src/server/audit/**                 (append-only AuditLog)
```

The frontend never knows which provider produced a record — it consumes the normalized
schema only. Presentation code (`src/components`) never performs financial math; it
formats values the server computed.

**Why a Next.js monolith with a strict server layer instead of FastAPI + separate SPA?**
One deployable, one type system shared end-to-end, server-only modules guarded by
`import "server-only"`. The service layer has no Next.js dependencies, so it can be
extracted into a standalone Node service later without rewrites.

## 4. Data model (normalized schema)

Canonical types: `src/server/domain/types.ts`. SQL: `database/schema.sql`.

```
User ─┬─< Account >── DataSource (provider, mode, lastSyncAt, status)
      │      └─< Transaction
      │      └─< Holding (instrument, qty, avgCost) ──> Instrument (NSE/BSE/AMFI)
      ├─< Asset       (connected via Account, or manual)
      ├─< Liability   (loan / card / BNPL; amortization params)
      ├─< NetWorthSnapshot (daily; per-class breakdown)
      ├─< ConsentRecord (purpose, scope, provider, grantedAt, expiresAt, revokedAt)
      ├─< SyncJob (account, status, startedAt, finishedAt, error)
      ├─< Category (system + user custom)
      └─< AuditLog (append-only; actor, action, target, metadata, at)
```

Money is stored as **integer paise** (`bigint` in SQL, `number` in TS — safe to ±9×10¹³ ₹).
Unit prices/NAVs are stored as decimals with 4 dp precision in SQL.

## 5. API contracts (REST, `/api/v1`)

All responses: `{ data, meta: { generatedAt, dataMode, sources[] } }` or
`{ error: { code, message } }`. Every handler calls `requireSession()` and scopes by `userId`.

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/login` · `/auth/logout` | session create/destroy |
| GET | `/me` | profile + feature gates |
| GET | `/overview` | net-worth summary, breakdown, recent tx, insights |
| GET | `/networth/history?range=1D\|1W\|1M\|3M\|6M\|1Y\|5Y\|ALL` | series + milestones |
| GET | `/accounts` · POST `/accounts/:id/sync` · POST `/accounts/sync` · DELETE `/accounts/:id` | account mgmt |
| GET | `/transactions?q&methods&types&categories&accounts&from&to&min&max&cursor` | filter + NL search |
| PATCH | `/transactions/:id` | recategorize / notes |
| GET | `/portfolio` | holdings + analytics |
| GET | `/assets` · POST `/assets` · DELETE `/assets/:id` | assets (manual CRUD) |
| GET | `/liabilities` · POST `/liabilities` | liabilities + schedules |
| GET | `/analytics?months=12` | spending analytics |
| POST | `/assistant` | data-grounded Q&A |
| GET | `/consents` · POST `/consents/:id/revoke` | consent manager |
| GET | `/privacy/export` · POST `/privacy/delete-request` | DPDP rights |
| GET | `/audit` | audit timeline |
| GET | `/compliance` | public compliance config |

## 6. Provider abstraction

```ts
interface FinancialDataProvider {
  id; kind: "ACCOUNT_AGGREGATOR"|"BANK"|"CREDIT_CARD"|"DEBIT_CARD"|"BROKER"|"MUTUAL_FUND"|"MANUAL";
  mode: "LIVE"|"DEMO";
  fetchAccounts(consent): Promise<NormalizedAccount[]>;
  fetchTransactions(account, since): Promise<NormalizedTransaction[]>;
  fetchHoldings?(account): Promise<NormalizedHolding[]>;
  revoke(consent): Promise<void>;
}
interface MarketDataProvider {
  mode: "LIVE"|"DELAYED"|"DEMO";
  getQuote(symbol); getHistoricalPrices(symbol, from, to);
  getPortfolioValue(holdings); getMarketStatus();
}
```
Registry: `src/server/providers/registry.ts`. Swapping mock → real = register a new class.

## 7. Component hierarchy

```
AppShell (Sidebar, Header[SearchCommand, SyncStatus, NotificationCenter, ProfileMenu], DataModeBanner)
 ├─ OverviewPage: NetWorthHero(NetWorthCard, AnimatedNumber, DateRangeSelector, NetWorthChart)
 │                AssetAllocation(+ ThreeDWealthGraph lazy) · LiabilityOverview · PortfolioCard
 │                CashFlowChart · InsightsList · TransactionTable(compact)
 ├─ TransactionsPage: FilterBar · NLSearch · TransactionTable(virtualized) · TransactionDetails
 ├─ InvestmentsPage: FinancialMetric[] · HoldingTable(stocks|mf|etf) · allocation charts
 ├─ AssetsPage · LiabilitiesPage(DebtTimeline) · AnalyticsPage · AccountsPage(AccountCard)
 ├─ SettingsPage: ConsentManager · FeatureGates · Categories · DataRights · AuditTimeline
 └─ LegalPage: ComplianceDisclosure(from ComplianceConfig) · Methodology
Shared: DataSourceBadge, FinancialMetric, Skeleton, EmptyState, AssistantPanel
```

## 8. Design system

* Dark-first. Surfaces: `#0A0B0D` → `#101114` → `#16181C`; hairline borders `rgba(255,255,255,.07)`.
* Text: `#ECEDEE` primary, `#8B8F98` secondary, `#5C6069` tertiary.
* One accent: **Meridian gold** `#C9A86A` (brand, focus, selection). State colours:
  gain `#3FB68B`, loss `#E5484D` (desaturated), warn `#D9A441`.
* Type: Bodoni Moda (headings, wordmark) + Manrope (UI and figures, tabular-nums) + IBM Plex Mono (tickers, references). Sizes 11/12/13/14/16/20/28/44/56.
* Spacing 4-pt grid. Radius 6/10 (restrained). Elevation via border+shadow, not blur.
* Motion: 150–500ms, `cubic-bezier(.2,.8,.2,1)`; all motion honours `prefers-reduced-motion`.
* Light theme tokens exist but dark is primary.

## 9. Security boundaries

* **Trust boundary = route handler.** Browser is untrusted; every handler authenticates,
  validates input with zod and scopes queries by session `userId`.
* Sessions: 256-bit opaque random IDs, server-side store, `httpOnly; SameSite=Lax; Secure(prod)`,
  8h absolute / 30 min idle timeout, rotated on login, destroyed on logout.
* Passwords: scrypt (N=2¹⁴) with per-user salt, constant-time compare.
* Rate limiting (token bucket) on auth + assistant + sync endpoints.
* Security headers (CSP, frame-ancestors none, nosniff, referrer policy) in `next.config.ts`.
* Secrets only in env (`.env.local`); server modules import `server-only`.
* Persistence snapshot encrypted with AES-256-GCM (`DATA_ENCRYPTION_KEY`).
* Never stored anywhere: bank passwords, UPI PINs, CVVs, OTPs, broker passwords.
  Account numbers are masked (`XXXX1234`) at ingestion.

## 10. Compliance / configuration layer

`src/config/compliance.config.ts` → `ComplianceConfig` (entityName, entityType, registrations[],
disclosures, investorCharterUrl, grievance contact, privacy/ToS versions, riskDisclosures).
Empty registrations ⇒ UI states plainly that the entity is **not** registered with SEBI and
provides no investment advice. No placeholder registration numbers exist anywhere.

Feature gates (`TRACKING, ANALYTICS, EDUCATION, RESEARCH, ADVISORY, EXECUTION, DISTRIBUTION`)
live in the same config. Regulated gates default **off** and `assertGate()` blocks server code
paths; enabling them requires `registrations` to contain a matching registration type.

## 11. Phased plan

| Phase | Deliverable | Status in this repo |
|---|---|---|
| 1 Foundation | Next.js/TS/Tailwind, design tokens, auth, repository, domain model, security, compliance config | ✅ |
| 2 Dashboard | Net worth hero/chart, assets, liabilities, portfolio card, cash flow | ✅ |
| 3 Transactions | Unified engine, filters, NL search, recategorization, virtualized list | ✅ |
| 4 Investments | Holdings, P&L, XIRR/CAGR, sector/asset allocation, concentration | ✅ |
| 5 Visualization | 3D wealth graph (lazy, fallback), motion system, microinteractions | ✅ |
| 6 Integrations | Provider registry + mock providers; AA/broker/MF adapters are stubs | 🟡 interfaces |
| 7 AI | Deterministic data-grounded assistant w/ citations; LLM adapter gated | 🟡 deterministic |
| 8 Commercial | Consent, export, deletion, audit, disclosures UI; legal texts need counsel | 🟡 scaffolding |

## 12. Deliberate library choices

* **Recharts** – charts. **motion** – UI transitions & number tweening.
* **@react-three/fiber + drei** – 3D, loaded via `next/dynamic` only on demand.
* **cmdk** – ⌘K palette. **@tanstack/react-virtual** – transaction virtualization.
* **Anime.js – not used.** Every animation in the MVP is covered by CSS or motion; adding it
  would be a dependency without a benefit, which §24 explicitly asks us to avoid.
