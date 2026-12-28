# MirchiIQ — Telugu-First Decision Tool for Guntur Chilli Growers

**MirchiIQ** helps Guntur chilli farmers answer two concrete questions at the market yard without requiring a market forecast:
1. **How many bags must be sold today** (given actual buyer quote, charges, storage rent timing, and settlement date) to cover cash obligations due by a deadline?
2. **What future price per quintal** must the remaining stored bags earn after shrinkage and carrying costs to beat selling everything today?

> **Status & Scope Disclosure:** The `/demo` route and `domain/fixtures.ts` contain the synthetic 60-bag Teja worked case from the design specification. Replace every fee, weight, and date assumption with verified local tariffs and buyer offers in live use.

## Architecture & Repository Boundaries

- `app/` — Next.js App Router pages (`/`, `/demo`, `/drying`, `/evidence`, `/p/[token]`) and API route handlers (`/api/market`, `/api/weather`, `/api/decisions`, `/api/stock-events`, `/api/readings`, `/api/passports`).
- `components/` — Telugu/English workflow UI, unit confirmation, read-aloud controls, KallamGuard tray & weather panel, QR passport builder, and market evidence charts.
- `domain/` — Pure TypeScript calculation engine (integer paise and integer grams; zero DB or browser dependencies).
- `workers/` — TypeScript Web Worker (`calculation.worker.ts`) executing pure cost math and seeded resampling with stale-job cancellation.
- `lib/` — Server-side adapters (`agmarknetAdapter.ts`, `openMeteoAdapter.ts`, `dataStore.ts`, `authAndSecurity.ts`, `speech.ts`, `i18n.ts`).
- `migrations/` — PostgreSQL schema (`20261228010100_core_lots_and_rls.sql`–`20261228010500_seed_datasets.sql`) with Row-Level Security (`auth.uid()` / `current_actor_id()`), bag conservation checks, and idempotency tables.
- `tests/` — Automated Vitest suite covering all release-blocking cases (60-bag fixture, break-even boundary ₹14,774 vs ₹14,775, fee timing, Page 9 late-advance shortfall, sparse-history gating, drying measurement conflicts, idempotency, concurrency, authorization, and QR revocation).
- `docs/` — Methodology, pilot interview worksheet, AWS Amplify operations & recovery runbook, and 165-second demo script + article.

## Quick Start

```bash
npm install
npm test
npm run typecheck
npm run build
npm run dev
```

Open `http://localhost:3000` for the private guest calculator or `http://localhost:3000/demo` for the 60-bag Teja synthetic fixture.
