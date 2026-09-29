# Meridian: a wealth command center

One dashboard for your entire financial life: live net worth, assets, liabilities, investments, bank/UPI/card transactions and spending analytics. It's India-first (INR, NSE/BSE, UPI, Account Aggregator) and dark-first, and it's built as a real product architecture rather than a UI mock.

> **Tracking and analytics only. Not investment advice.** This build runs entirely on a
> synthetic **DEMO** dataset with simulated market prices. Every screen says so.

## Quick start

```bash
npm install
npm run dev          # http://localhost:3000
```

Sign in with **aarav@meridian.demo** / **meridian-demo** (override with `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD`).

Sign-in is a real HTML form post, so it works even if client JavaScript fails to load. You can open the dev server via `localhost`, `127.0.0.1` or your LAN IP (see `allowedDevOrigins` in `next.config.ts`). Over plain HTTP the session cookie isn't marked `Secure`; behind HTTPS it's the hardened `__Host-` cookie. Sessions live in memory, so restarting the server signs you out.

```bash
npm test             # finance engine, NL query parser, seed invariants
npm run typecheck
npm run build && npm start
npm run reset-data   # delete the encrypted local snapshot; a fresh dataset is generated on next start
```

Copy `.env.example` to `.env.local`. In production, `DATA_ENCRYPTION_KEY` (32 bytes, base64) is **required**, and `SITE_URL` should be set to your domain (see below).

## Custom domain & search

1. **Set `SITE_URL`** to the canonical origin, e.g. `SITE_URL=https://<your-domain>`, in the build *and* runtime environment. Canonical tags, `sitemap.xml`, `robots.txt`, `llms.txt`, Open Graph/Twitter cards and structured data all derive from it; `next build` warns if it's missing. On Vercel the production domain is used automatically when it's unset.
2. **Point DNS at your host**: apex `A`/`ALIAS` and `www` `CNAME`, per your provider. Pick one host as canonical and have the platform 308-redirect the other to it.
3. **Serve over HTTPS only.** The app sends `Strict-Transport-Security` with `includeSubDomains; preload`, which applies to every subdomain of the domain you use.

What ships:

| | |
|---|---|
| Indexing | `/login` and `/legal` are indexable and listed in `sitemap.xml`. Signed-in pages are `noindex, nofollow`; 404s are `noindex`. `robots.txt` keeps crawlers out of `/api/`. |
| Metadata | A unique title, description and canonical URL on every page, one `<h1>` per page, and breadcrumbs (with `BreadcrumbList` data) on every sub-page |
| Structured data | `Organization` and `WebSite` site-wide, `WebApplication` on sign-in, `WebPage` on legal. Legal name, CIN, registered address and support email are added automatically once they're filled in `src/config/compliance.config.ts`. There's no `LocalBusiness` markup because Meridian has no premises customers visit. |
| Sharing & icons | 1200×630 share image (`src/app/opengraph-image.tsx`, rendered at build with the brand fonts in `src/assets/fonts`), `favicon.ico`, SVG icon, Apple touch icon, and web manifest with maskable icons |
| `llms.txt` | A plain-language summary for language models, generated from the same config as the site |

## What works

| Area | Highlights |
|---|---|
| Overview | Animated net worth, today's change, 1D–ALL chart with asset/liability overlays and milestones, allocation (2D bar or interactive **3D wealth graph**), liabilities, portfolio, cash flow, recent transactions, data-backed insights |
| Transactions | ~6,300 transactions across bank, UPI, credit/debit cards; natural-language search (*"Swiggy above ₹500 this month"*); method, date, category, account, type and amount filters; virtualized infinite list; expandable details; recategorize and add notes; CSV export |
| Investments | Stocks, mutual funds and ETFs with qty, average price, LTP, P&L, today's change, per-holding XIRR; portfolio XIRR and CAGR; sector, class and fund-category allocation; concentration (HHI, effective N); hover-linked price chart |
| Assets / Liabilities | Connected and manual assets with 12-month history, add/revalue/delete; loans from amortization schedules, cards with utilization, debt timeline |
| Analytics | Income vs expenses, net cash flow, savings rate, category and merchant breakdowns, detected subscriptions and recurring commitments |
| Accounts | Provider-grouped accounts, per-account and global sync with live status, consent expiry and renewal, disconnect |
| Assistant | Answers questions from your own data with sources and assumptions; declines advice requests |
| ⌘K | Navigation, actions and live transaction search; `g` then a letter for page shortcuts |
| Privacy & compliance | Consent manager, JSON export, scoped erasure, hash-chained audit log, feature gates, public `/legal` page with full methodology |

## Architecture

```
src/
  app/                 Next.js App Router: pages (client) + /api/v1 route handlers (transport only)
  components/          Presentation: shell, charts, 3D, overview, transactions, ui primitives
  assets/fonts/        Static brand fonts (OFL) used to render the share image
  config/              ComplianceConfig (every legal/regulatory statement) and site identity (domain, name, copy)
  lib/                 Client-safe helpers: INR/IST formatting, API client, validated chart palette
  server/
    domain/            Canonical provider-agnostic schema (Money = integer paise)
    finance/           Pure math: XIRR, CAGR, amortization, portfolio, cash flow (unit-tested)
    providers/         FinancialDataProvider & MarketDataProvider + DEMO implementations, AA slot
    repo/              Repository interface; encrypted in-memory implementation
    services/          Use-cases: valuation engine, net worth, portfolio, analytics, sync, assistant…
    security/          Sessions, scrypt, AES-256-GCM, rate limiting
    compliance/        Feature gates
    audit/             Hash-chained audit log
    seed/              Deterministic 5-year demo simulation
database/schema.sql    PostgreSQL target schema with row-level security
docs/                  ARCHITECTURE.md (design & plan), COMPLIANCE.md (launch checklist)
```

Every figure is **derived**, never typed in. Balances come from transactions, positions from lots × prices, history from daily snapshots, and loans from their schedules. The demo seed simulates salary, rent, EMIs, SIPs, card cycles and more, day by day since July 2021, so all the numbers agree with each other.

### Swapping in real integrations

- **Market data:** implement `MarketDataProvider` (`LIVE` / `DELAYED`) and register it in `server/providers/registry.ts`.
- **Bank data:** complete `providers/financial/account-aggregator.ts` once an FIU agreement with a licensed AA is in place.
- **Database:** implement `Repository` against `database/schema.sql` (PostgresRepository). Services don't change.
- **Background jobs:** move `runSync` to a queue worker for multi-instance deployments.

## Security notes

- An httpOnly, SameSite session cookie carries an opaque server-side session (30 min idle, 8 h absolute).
- Mutating requests require a same-origin `Origin`. Inputs are validated with zod. Every repository call is scoped by `userId`.
- CSP, HSTS, `frame-ancestors 'none'`, `nosniff` and a no-store API cache are set in `next.config.ts`.
- The app never asks for or stores bank passwords, UPI PINs, CVVs, OTPs or broker passwords.

## Design choices

- **Obsidian & champagne:** warm ivory type, champagne-gold accents and gradient hairlines, and a gold sheen on the net-worth figure.
- **Type:** Bodoni Moda (variable, optical sizes) for headings and the wordmark, Manrope for the interface and every figure (tabular numerals, ₹), and IBM Plex Mono for tickers and references. All are self-hosted by `next/font`. Bodoni Moda has no ₹ glyph, so it's never used for amounts.
- **3D & motion:** a GPU-shaded gold-dust field with gems (login and hero), a 3D jewellery-ring allocation chart, the asset constellation, a 3D coverflow of top holdings, metal credit cards and cursor-tilt cards with glare.
- **More motion:** staggered page entrances, word-by-word title reveals, and Lenis inertial scrolling (MIT).
- **Framer Marketplace components** can't be embedded in this app (Framer runtime and per-site licences), so equivalent effects are implemented natively.
- Every 3D view is lazy-loaded, pauses offscreen, falls back without WebGL, and is off under `prefers-reduced-motion`.
- **Lean first load:** charts (Recharts), the ⌘K palette, the assistant and dialogs load on demand. Chart code is fetched in parallel with each page's data, and overlays are prefetched when the browser is idle. Production builds contain no source maps, for either browser or server.
- Chart colours come from a palette validated for colour-vision deficiency and contrast (`src/lib/palette.ts`); colour follows the entity, never its rank. Text tokens meet WCAG AA.
- **Anime.js is deliberately not used.** CSS and `motion` cover every animation (§24 of the brief).
