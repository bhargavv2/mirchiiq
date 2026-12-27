# MirchiIQ Calculation & Evidence Methodology

## 1. HoldTheHeat (Deadline-Aware Bag Split & Break-Even)
- **Units:** Integer paise (`1 INR = 100 paise`), integer grams (`1 kg = 1,000 g`, `1 qtl = 100,000 g`), and explicit basis points (`1% = 100 bps`). Intermediate arithmetic preserves full precision and rounds at the contract settlement boundary.
- **Cash by deadline:** For `x` bags sold now and `N - x` retained:
  `cash_by_deadline(x) = available_cash + buyer_proceeds(x, settled_on_or_before_due_date) - prepaid_storage(N - x) + confirmed_credit_disbursed_on_or_before_due_date`.
- **Break-even price (`P`):**
  `P = (net_today_per_bag + future_handling + prepaid_storage + withdrawal_storage + carrying + future_fixed/retained) / (stored_qtl_per_bag * (1 - commission) * (1 - quality_deduction))`.
  Whole-rupee threshold rounds up (`ceil`), while exact threshold verification tests before rounding (`₹14,774` fails and `₹14,775` passes in the 60-bag fixture).

## 2. KallamGuard (Drying Records & IST Weather)
- **Wet-basis estimate:**
  `dry_solids = initial_net_grams * (1 - initial_moisture_fraction)`
  `estimated_moisture = 1 - (dry_solids / current_net_grams)`
- **Guards:** Missing initial reading outputs weight change only. Swapped samples or material removal suspend estimation. Inferred solids exceeding current net weight reject estimation. No tray reading or e-NAM band represents aflatoxin testing, food safety, or export eligibility.
- **Weather:** Stored in UTC and displayed in `Asia/Kolkata` (IST). Expired forecasts become `unavailable_expired` and are never converted to 0% rain.

## 3. Decision Science & Evidence Gating
- Matched seasons require identical market, dry commodity, variety, grade, and valid start/end prices.
- Fewer than 5 matched seasons block historical odds and fall back to deterministic cost arithmetic.
- With 5+ matched seasons, intact seasons are resampled with a recorded Mulberry32 seed, preserving the actual offer gap across the same sampled paths for every split.
