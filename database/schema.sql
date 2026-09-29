-- Meridian — PostgreSQL schema (target for PostgresRepository).
-- Mirrors src/server/domain/types.ts and src/server/repo/schema.ts table-for-table.
-- Money: BIGINT paise. Unit prices: NUMERIC(18,4) paise. Timestamps: TIMESTAMPTZ (UTC).
-- Every user-owned table carries user_id and is protected by row-level security.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

-- ───────────────────────── Identity ─────────────────────────
CREATE TABLE users (
  id             TEXT PRIMARY KEY,
  email          CITEXT UNIQUE NOT NULL,
  name           TEXT NOT NULL,
  password_hash  TEXT NOT NULL,              -- scrypt$N$salt$hash
  city           TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  id             TEXT PRIMARY KEY,           -- 256-bit opaque token (store a hash in prod)
  user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at     TIMESTAMPTZ NOT NULL,
  last_seen_at   TIMESTAMPTZ NOT NULL,
  expires_at     TIMESTAMPTZ NOT NULL
);
CREATE INDEX ON sessions (user_id);

-- ───────────────────────── Sources & consent ─────────────────────────
CREATE TYPE data_mode AS ENUM ('LIVE', 'DELAYED', 'DEMO');
CREATE TYPE provider_kind AS ENUM ('ACCOUNT_AGGREGATOR','BANK','UPI','CREDIT_CARD','DEBIT_CARD','BROKER','MUTUAL_FUND','MANUAL');

CREATE TABLE data_sources (
  id           TEXT PRIMARY KEY,
  provider_id  TEXT NOT NULL,
  name         TEXT NOT NULL,
  kind         provider_kind NOT NULL,
  mode         data_mode NOT NULL,
  attribution  TEXT NOT NULL
);

CREATE TYPE consent_status AS ENUM ('ACTIVE','PAUSED','REVOKED','EXPIRED');
CREATE TABLE consent_records (
  id               TEXT PRIMARY KEY,
  user_id          TEXT NOT NULL REFERENCES users(id),
  provider_id      TEXT NOT NULL,
  provider_name    TEXT NOT NULL,
  purpose          TEXT NOT NULL,
  data_types       TEXT[] NOT NULL,
  account_ids      TEXT[] NOT NULL,
  status           consent_status NOT NULL,
  granted_at       TIMESTAMPTZ NOT NULL,
  expires_at       TIMESTAMPTZ NOT NULL,
  revoked_at       TIMESTAMPTZ,
  fetch_frequency  TEXT NOT NULL,
  artefact_ref     TEXT NOT NULL             -- AA consent handle; never credentials
);
CREATE INDEX ON consent_records (user_id);

-- Provider OAuth/API tokens live in a separate, envelope-encrypted table readable only by the sync worker role.
CREATE TABLE provider_tokens (
  consent_id       TEXT PRIMARY KEY REFERENCES consent_records(id) ON DELETE CASCADE,
  ciphertext       BYTEA NOT NULL,           -- AES-256-GCM, key from KMS
  key_version      INT NOT NULL,
  rotated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ───────────────────────── Accounts & transactions ─────────────────────────
CREATE TABLE accounts (
  id               TEXT PRIMARY KEY,
  user_id          TEXT NOT NULL REFERENCES users(id),
  name             TEXT NOT NULL,
  institution      TEXT NOT NULL,
  type             TEXT NOT NULL CHECK (type IN ('SAVINGS','CURRENT','CREDIT_CARD','BROKERAGE','MUTUAL_FUND','CASH','LOAN','OTHER')),
  account_group    TEXT NOT NULL CHECK (account_group IN ('BANK','CREDIT_CARD','INVESTMENT','LOAN','OTHER')),
  masked_number    TEXT CHECK (masked_number IS NULL OR masked_number ~ '^X+'),   -- full numbers are never stored
  balance          BIGINT NOT NULL,
  credit_limit     BIGINT,
  currency         CHAR(3) NOT NULL DEFAULT 'INR',
  data_source_id   TEXT NOT NULL REFERENCES data_sources(id),
  status           TEXT NOT NULL CHECK (status IN ('CONNECTED','SYNCING','ERROR','DISCONNECTED','MANUAL')),
  last_synced_at   TIMESTAMPTZ NOT NULL,
  consent_id       TEXT REFERENCES consent_records(id),
  opened_at        DATE
);
CREATE INDEX ON accounts (user_id);

CREATE TABLE categories (
  id        TEXT PRIMARY KEY,
  user_id   TEXT REFERENCES users(id),        -- NULL = system category
  name      TEXT NOT NULL,
  kind      TEXT NOT NULL CHECK (kind IN ('EXPENSE','INCOME','TRANSFER')),
  color     TEXT NOT NULL
);

CREATE TABLE transactions (
  id               TEXT PRIMARY KEY,
  user_id          TEXT NOT NULL REFERENCES users(id),
  account_id       TEXT NOT NULL REFERENCES accounts(id),
  posted_at        TIMESTAMPTZ NOT NULL,
  amount           BIGINT NOT NULL CHECK (amount > 0),
  direction        TEXT NOT NULL CHECK (direction IN ('DEBIT','CREDIT')),
  type             TEXT NOT NULL CHECK (type IN ('INCOME','EXPENSE','TRANSFER','INVESTMENT','WITHDRAWAL','REFUND','EMI','INTEREST','DIVIDEND')),
  method           TEXT NOT NULL CHECK (method IN ('UPI','CREDIT_CARD','DEBIT_CARD','BANK_TRANSFER','CASH','INVESTMENT','AUTO_DEBIT')),
  merchant         TEXT NOT NULL,
  category_id      TEXT NOT NULL REFERENCES categories(id),
  reference_id     TEXT,
  notes            TEXT,
  status           TEXT NOT NULL CHECK (status IN ('POSTED','PENDING','FAILED','REVERSED')),
  data_source_id   TEXT NOT NULL REFERENCES data_sources(id),
  recurring_key    TEXT,
  UNIQUE (account_id, reference_id, posted_at)  -- idempotent re-sync
);
CREATE INDEX ON transactions (user_id, posted_at DESC);
CREATE INDEX ON transactions (user_id, category_id, posted_at DESC);
CREATE INDEX ON transactions USING gin (to_tsvector('simple', merchant || ' ' || coalesce(notes, '')));

-- ───────────────────────── Investments ─────────────────────────
CREATE TABLE instruments (
  symbol       TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  exchange     TEXT NOT NULL CHECK (exchange IN ('NSE','BSE','AMFI')),
  isin         TEXT,
  asset_class  TEXT NOT NULL CHECK (asset_class IN ('EQUITY','ETF','MUTUAL_FUND')),
  sector       TEXT NOT NULL
);

CREATE TABLE holdings (
  id               TEXT PRIMARY KEY,
  user_id          TEXT NOT NULL REFERENCES users(id),
  account_id       TEXT NOT NULL REFERENCES accounts(id),
  symbol           TEXT NOT NULL REFERENCES instruments(symbol),
  data_source_id   TEXT NOT NULL REFERENCES data_sources(id),
  UNIQUE (account_id, symbol)
);

CREATE TABLE holding_lots (
  holding_id   TEXT NOT NULL REFERENCES holdings(id) ON DELETE CASCADE,
  trade_date   DATE NOT NULL,
  quantity     NUMERIC(20,6) NOT NULL,
  price        NUMERIC(18,4) NOT NULL          -- paise per unit
);
CREATE INDEX ON holding_lots (holding_id, trade_date);

-- Cached prices from the licensed market-data provider (never user-entered).
CREATE TABLE price_history (
  symbol       TEXT NOT NULL REFERENCES instruments(symbol),
  trade_date   DATE NOT NULL,
  close        NUMERIC(18,4) NOT NULL,
  mode         data_mode NOT NULL,
  PRIMARY KEY (symbol, trade_date)
);

-- ───────────────────────── Assets & liabilities ─────────────────────────
CREATE TABLE assets (
  id               TEXT PRIMARY KEY,
  user_id          TEXT NOT NULL REFERENCES users(id),
  name             TEXT NOT NULL,
  category         TEXT NOT NULL,
  institution      TEXT NOT NULL,
  source           TEXT NOT NULL CHECK (source IN ('CONNECTED','MANUAL')),
  data_source_id   TEXT NOT NULL REFERENCES data_sources(id),
  acquired_at      DATE NOT NULL,
  purchase_value   BIGINT NOT NULL,
  notes            TEXT,
  last_updated_at  TIMESTAMPTZ NOT NULL
);
CREATE TABLE asset_valuations (
  asset_id    TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  valued_on   DATE NOT NULL,
  value       BIGINT NOT NULL,
  PRIMARY KEY (asset_id, valued_on)
);

CREATE TABLE liabilities (
  id                  TEXT PRIMARY KEY,
  user_id             TEXT NOT NULL REFERENCES users(id),
  name                TEXT NOT NULL,
  type                TEXT NOT NULL CHECK (type IN ('HOME_LOAN','PERSONAL_LOAN','EDUCATION_LOAN','VEHICLE_LOAN','BNPL','OTHER')),
  institution         TEXT NOT NULL,
  source              TEXT NOT NULL CHECK (source IN ('CONNECTED','MANUAL')),
  data_source_id      TEXT NOT NULL REFERENCES data_sources(id),
  principal           BIGINT NOT NULL,
  interest_rate_bps   INT NOT NULL,
  tenure_months       INT NOT NULL,
  start_date          DATE NOT NULL,
  emi_day             SMALLINT NOT NULL CHECK (emi_day BETWEEN 1 AND 28),
  fixed_outstanding   BIGINT,
  account_id          TEXT REFERENCES accounts(id),
  last_updated_at     TIMESTAMPTZ NOT NULL
);

-- Materialized daily snapshots (written by a nightly job; today's value is computed live).
CREATE TABLE net_worth_snapshots (
  user_id       TEXT NOT NULL REFERENCES users(id),
  snapshot_on   DATE NOT NULL,
  assets        BIGINT NOT NULL,
  liabilities   BIGINT NOT NULL,
  net_worth     BIGINT NOT NULL,
  by_category   JSONB NOT NULL,
  PRIMARY KEY (user_id, snapshot_on)
);

-- ───────────────────────── Operations, audit, privacy ─────────────────────────
CREATE TABLE sync_jobs (
  id               TEXT PRIMARY KEY,
  user_id          TEXT NOT NULL REFERENCES users(id),
  account_id       TEXT NOT NULL REFERENCES accounts(id),
  status           TEXT NOT NULL CHECK (status IN ('QUEUED','RUNNING','SUCCEEDED','FAILED')),
  started_at       TIMESTAMPTZ NOT NULL,
  finished_at      TIMESTAMPTZ,
  records_fetched  INT,
  error            TEXT
);
CREATE INDEX ON sync_jobs (user_id, started_at DESC);

-- Append-only: the application role has INSERT/SELECT only (no UPDATE/DELETE).
CREATE TABLE audit_logs (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL,
  actor       TEXT NOT NULL CHECK (actor IN ('user','system')),
  action      TEXT NOT NULL,
  target      TEXT,
  metadata    JSONB,
  at          TIMESTAMPTZ NOT NULL,
  prev_hash   CHAR(64) NOT NULL,
  hash        CHAR(64) NOT NULL UNIQUE
);
CREATE INDEX ON audit_logs (user_id, at);

CREATE TABLE deletion_requests (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL,
  requested_at  TIMESTAMPTZ NOT NULL,
  scope         TEXT NOT NULL CHECK (scope IN ('ALL','TRANSACTIONS','MANUAL_ASSETS')),
  status        TEXT NOT NULL CHECK (status IN ('RECEIVED','PROCESSING','COMPLETED'))
);

-- ───────────────────────── Row-level security ─────────────────────────
-- The app sets `SET LOCAL app.user_id = '<session user>'` per request/transaction.
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['accounts','transactions','holdings','assets','liabilities','consent_records','sync_jobs','net_worth_snapshots','deletion_requests']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY owner_only ON %I USING (user_id = current_setting(''app.user_id'', true))', t);
  END LOOP;
END $$;
