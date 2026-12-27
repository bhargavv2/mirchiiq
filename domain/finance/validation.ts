import {
  CashObligation,
  CreditTerms,
  HoldTheHeatInput,
  Paise,
  StorageTariff
} from "../types";

export function validateCurrencyPrecision(amountPaise: Paise, fieldName: string): void {
  if (!Number.isSafeInteger(amountPaise)) {
    throw new Error(`${fieldName} must be an integer paise value.`);
  }
}

export function detectCalculationOverflow(value: number, label = "value"): void {
  if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) {
    throw new Error(`Numeric overflow detected in ${label}.`);
  }
}

export function validateMarketPrice(pricePerQtlPaise: Paise): void {
  validateCurrencyPrecision(pricePerQtlPaise, "pricePerQtlPaise");
  // Plausible dried chilli bounds: ₹500/qtl to ₹2,00,000/qtl
  if (pricePerQtlPaise < 50_000 || pricePerQtlPaise > 20_000_000) {
    throw new Error("Market price per quintal is outside plausible Guntur chilli bounds.");
  }
}

export function validateStorageTariff(tariff: StorageTariff): void {
  validateCurrencyPrecision(tariff.ratePaisePerBag, "ratePaisePerBag");
  if (tariff.ratePaisePerBag < 0 || tariff.billingPeriodDays <= 0) {
    throw new Error("Invalid storage tariff rate or billing period.");
  }
  if (tariff.weightBandMinGrams <= 0 || tariff.weightBandMaxGrams < tariff.weightBandMinGrams) {
    throw new Error("Invalid storage tariff weight band.");
  }
  if (tariff.effectiveUntil && tariff.effectiveUntil < tariff.effectiveFrom) {
    throw new Error("Storage tariff effectiveUntil cannot precede effectiveFrom.");
  }
}

export function validateInterestRate(credit: CreditTerms): void {
  if (credit.annualInterestBps < 0 || credit.annualInterestBps > 5000) {
    throw new Error("Interest rate basis points out of valid range (0–50%).");
  }
  if (credit.marginBps < 0 || credit.marginBps >= 10_000) {
    throw new Error("Margin basis points out of valid range.");
  }
}

export function validateCashRequirement(ob: CashObligation): void {
  validateCurrencyPrecision(ob.amountDuePaise, "amountDuePaise");
  if (ob.amountDuePaise < 0) {
    throw new Error("Cash requirement cannot be negative.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ob.dueDate)) {
    throw new Error("Cash requirement dueDate must be YYYY-MM-DD.");
  }
}

export function validateFinancialAssumptions(input: HoldTheHeatInput): string[] {
  const warnings: string[] = [];
  validateMarketPrice(input.offer.pricePerQtlPaise);
  validateStorageTariff(input.tariff);
  input.obligations.forEach(validateCashRequirement);
  if (input.credit) validateInterestRate(input.credit);

  if (input.futureWeightLossBps < 0 || input.futureWeightLossBps > 5000) {
    throw new Error("Future weight loss must be between 0% and 50%.");
  }
  if (!input.offer.settlementDate || input.offer.settlementUncertain) {
    warnings.push("Missing or uncertain buyer settlement date.");
  }
  if (input.credit?.enabled && input.credit.status === "in_progress") {
    warnings.push("Pending credit application contributes zero confirmed cash.");
  }
  return warnings;
}

export function validateRiskConstraints(params: {
  deadlineMissRate: number;
  maxAllowedMissRate: number;
}): boolean {
  return params.deadlineMissRate <= params.maxAllowedMissRate;
}
