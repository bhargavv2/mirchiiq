# 165-Second Demo Script & Submission Article Draft

## 165-Second Video Storyboard (Page 18)
- **0–25s:** Start with the farmer's cash deadline in Telugu ("మీకు ఏ తేదీ నాటికి ఎంత డబ్బు కావాలి?"). Open `/drying` to show KallamGuard's three separated evidence types (observation, meter, wet-basis estimate) and IST rain alert.
- **25–75s:** Switch to `/demo` (60-bag Teja synthetic fixture). Show why 22 bags leave ₹1,14,696 after ₹4,940 upfront rent (short of ₹1,20,000), while 23 bags yield ₹1,20,264 (₹264 cushion) and set a ₹14,775/qtl break-even threshold.
- **75–115s:** Toggle storage fee timing (upfront vs at-withdrawal) and settlement date/late credit advance to show feasibility updating live via the Web Worker.
- **115–145s:** Open `/evidence` to show the `< 5` season deterministic fallback gate (blocking unverified historical odds), then open `/drying`, generate a buyer QR passport, open `/p/[token]`, and click **Revoke Passport** to prove zero private details leak.
- **145–165s:** Show Amplify usage/cost checks, test suite pass results, and real pilot validation findings (keeping synthetic simulations clearly labelled).

---

## Article Draft: Why Guntur Chilli Growers Need a Deadline-First Sell-vs-Store Calculator (500+ Words)

### The Problem at the Yard
During peak arrivals at the Guntur Mirchi Yard, a grower standing beside 60 bags of Teja chilli rarely faces a pure price-forecasting problem. More often, they face a cash-timing problem: input suppliers, harvest labour, or family obligations are due within days, while cold-storage operators charge per-bag seasonal fees and buyers may settle days after weighment. Generic calculators ask growers to guess a future market price, ignore upfront storage rent deducted from today's cash, or blend unrelated quality grades together. In ANGRAU's June 2023–May 2024 Guntur series, "Normal" modal prices dropped 21.8% between February and April while "Special" modal prices fell just 1.6%, leaving a ₹4,867 per quintal gap in April alone. Treating one series as representative of every Teja lot misleads growers.

### What We Built
**MirchiIQ** is a Telugu-first Progressive Web App designed around three decoupled modules:
1. **HoldTheHeat (Deadline-Aware Bag Split & Break-Even Engine):** Captures bag count, net weight, variety, stalk status, buyer offer (always displaying both `/kg` and `/qtl` and flagging tenfold unit typos), fee timing, settlement date, and cash deadlines. Using integer paise and integer grams inside a TypeScript Web Worker, it computes the smallest whole-bag sale that meets the deadline and the exact whole-rupee break-even price required for the retained bags—without needing a market forecast.
2. **KallamGuard (Drying Log & Consented QR Passport):** Separates grower observations, moisture meter readings, and wet-basis tray weight estimates. If a tray sample is swapped, material is removed, or inferred dry solids exceed current net weight, estimation suspends automatically rather than guessing a grade. Consented buyer QR passports share only selected lot fields, explicitly list missing lab tests (such as aflatoxin), exclude all farmer debts, and can be revoked immediately.
3. **Dated Warehouse Credit & Evidence-Gated Decision Science:** Warehouse receipt loans default to OFF and model advances strictly on their actual disbursement dates so a two-day-late advance never hides an earlier cash shortfall. Historical resampling stays locked behind a five-matched-season minimum gate, defaulting to deterministic cost math when verified variety-grade history is sparse.

### Discovery & AWS Resources Used
Local Guntur studies highlight two realities: credit access and warehouse eligibility vary sharply across farms, and cold-storage sack tariffs (such as NCCD's FY2025 ₹130 reference) bundle specific billing periods and weight bands that must be captured per facility rather than silently converted into monthly rates. MirchiIQ runs its pure calculation engine locally and in a browser Web Worker for offline resilience on low-cost Android phones, backed by a Next.js API layer, PostgreSQL Row-Level Security (`auth.uid()`), idempotent optimistic-locking stock events, Data.gov.in / AGMARKNET ingestion with conflict quarantine, and Open-Meteo hourly forecasts converted to IST.

### Lessons, Changes, and Operating Cost
Building strictly from an auditable specification changed several design choices early: separating `upfront` vs `at-withdrawal` storage fees altered the minimum feasible sale in the 60-bag Teja fixture from 22 bags to 23 bags, and enforcing an explicit `unavailable_expired` state prevented stale weather caches from masquerading as zero rain risk. Under AWS Amplify's Basic plan allowances (5 vCPU-hours hosting/builds, 100 BCU-hours per backend, 1 GB-month database branch), the static-shell PWA and worker-offloaded math keep compute minimal, while external weather and commercial pilot licensing are tracked separately before onboarding paying FPO or cold-storage sites.
