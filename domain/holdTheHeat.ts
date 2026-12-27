import { computeInputDigest } from "./hash";
import { GRAMS_PER_QUINTAL, PAISE_PER_RUPEE } from "./units";
import {
  BagSplitEvaluation,
  Bps,
  BreakEvenResult,
  ENGINE_VERSION,
  Grams,
  HoldTheHeatInput,
  HoldTheHeatResult,
  Paise,
  StorageTariff
} from "./types";

function getTotalBags(input: HoldTheHeatInput): number {
  if (input.lot.bagGroups && input.lot.bagGroups.length > 0) {
    return input.lot.bagGroups.reduce((sum, g) => sum + g.bagCount, 0);
  }
  return input.lot.bagCount;
}

function getAverageBagGrams(input: HoldTheHeatInput): Grams {
  const totalBags = getTotalBags(input);
  if (totalBags <= 0) return 0;
  if (input.lot.bagGroups && input.lot.bagGroups.length > 0) {
    const totalGrams = input.lot.bagGroups.reduce(
      (sum, g) => sum + g.bagCount * g.netGramsPerBag,
      0
    );
    return Math.round(totalGrams / totalBags);
  }
  return input.lot.netGramsPerBag;
}

export function getPrepaidStoragePerBag(tariff: StorageTariff): Paise {
  if (tariff.billingMode === "upfront_per_retained_bag") {
    return tariff.ratePaisePerBag;
  }
  if (tariff.billingMode === "split_prepaid_and_withdrawal") {
    return tariff.prepaidPaisePerBag ?? 0;
  }
  return 0;
}

export function getWithdrawalStoragePerBag(tariff: StorageTariff): Paise {
  if (tariff.billingMode === "at_withdrawal_per_retained_bag") {
    return tariff.ratePaisePerBag;
  }
  if (tariff.billingMode === "split_prepaid_and_withdrawal") {
    return tariff.withdrawalPaisePerBag ?? 0;
  }
  return 0;
}

/**
 * Computes net cash paid by buyer per bag sold today (in paise).
 * Keeps intermediate arithmetic in floating precision and rounds at the bag settlement boundary.
 */
export function computeNetBuyerPaysPerBag(input: HoldTheHeatInput, bagGrams: Grams): Paise {
  const grossPerBag = (bagGrams / GRAMS_PER_QUINTAL) * input.offer.pricePerQtlPaise;
  const qualityAdj = 1 - (input.offer.moistureCutBps ?? 0) / 10_000;
  const afterMoistureGross = grossPerBag * qualityAdj;
  const commissionFactor = 1 - input.offer.commissionBps / 10_000;
  const netBeforeRounding =
    afterMoistureGross * commissionFactor - input.offer.handlingPaisePerBag;
  return Math.round(netBeforeRounding);
}

/**
 * Computes total net cash from selling `soldBags` today (before upfront storage rent).
 */
export function computeBuyerTotalProceeds(
  input: HoldTheHeatInput,
  soldBags: number
): Paise {
  if (soldBags <= 0) return 0;
  const avgGrams = getAverageBagGrams(input);
  const perBag = computeNetBuyerPaysPerBag(input, avgGrams);
  const fixedCharges = soldBags > 0 ? input.offer.fixedSaleChargesPaise : 0;
  return Math.max(0, perBag * soldBags - fixedCharges);
}

/**
 * Evaluates dated cash availability against obligations up to the primary deadline.
 */
export function evaluateBagSplit(
  input: HoldTheHeatInput,
  soldNowBags: number
): BagSplitEvaluation {
  const totalBags = getTotalBags(input);
  const clampedSold = Math.max(0, Math.min(totalBags, Math.round(soldNowBags)));
  const retainedBags = totalBags - clampedSold;
  const avgGrams = getAverageBagGrams(input);

  const buyerPaysNowPaise = computeBuyerTotalProceeds(input, clampedSold);
  const prepaidPerBag = getPrepaidStoragePerBag(input.tariff);
  const withdrawalPerBag = getWithdrawalStoragePerBag(input.tariff);

  const prepaidStoragePaise = retainedBags * prepaidPerBag;
  const withdrawalStoragePaise = retainedBags * withdrawalPerBag;

  const obligations = [...input.obligations].sort((a, b) =>
    a.dueDate.localeCompare(b.dueDate)
  );
  const primaryDeadline =
    obligations.length > 0 ? obligations[obligations.length - 1].dueDate : null;
  const totalDueByDeadlinePaise = obligations.reduce(
    (sum, ob) => sum + ob.amountDuePaise,
    0
  );

  const missingOrUncertainSettlement =
    !input.offer.settlementDate || Boolean(input.offer.settlementUncertain);

  const settlementAfterDeadline = Boolean(
    primaryDeadline &&
      input.offer.settlementDate &&
      input.offer.settlementDate > primaryDeadline
  );

  // Dated cash check: walk obligations in date order
  let runningShortfall = 0;
  let runningCash = input.availableCashPaise - prepaidStoragePaise;

  const buyerSettlesByDate = (date: string): boolean => {
    if (missingOrUncertainSettlement || !input.offer.settlementDate) return false;
    return input.offer.settlementDate <= date;
  };

  const credit = input.credit;
  const creditUsableOnDate = (date: string): boolean => {
    if (!credit || !credit.enabled) return false;
    if (credit.status !== "approved" && credit.status !== "disbursed") return false;
    if (!credit.disbursementDate || credit.disbursementDate > date) return false;
    if (retainedBags < credit.maxPledgeableBags && credit.maxPledgeableBags > 0) {
      // If credit requires more pledged bags than retained, ineligible unless scaled;
      // Caller checks pledge capacity separately; here require retainedBags > 0.
      return retainedBags > 0;
    }
    return retainedBags > 0;
  };

  let buyerCashCredited = false;
  let creditCashCredited = false;

  for (const ob of obligations) {
    if (!buyerCashCredited && buyerSettlesByDate(ob.dueDate)) {
      runningCash += buyerPaysNowPaise;
      buyerCashCredited = true;
    }
    if (!creditCashCredited && creditUsableOnDate(ob.dueDate) && credit) {
      runningCash += credit.approvedNetAdvancePaise;
      creditCashCredited = true;
    }
    runningCash -= ob.amountDuePaise;
    if (runningCash < 0) {
      runningShortfall = Math.max(runningShortfall, -runningCash);
    }
  }

  // Cash available by the final deadline
  let cashByDeadlinePaise = input.availableCashPaise - prepaidStoragePaise;
  if (
    !missingOrUncertainSettlement &&
    input.offer.settlementDate &&
    (!primaryDeadline || input.offer.settlementDate <= primaryDeadline)
  ) {
    cashByDeadlinePaise += buyerPaysNowPaise;
  }
  if (
    credit &&
    credit.enabled &&
    (credit.status === "approved" || credit.status === "disbursed") &&
    credit.disbursementDate &&
    (!primaryDeadline || credit.disbursementDate <= primaryDeadline) &&
    retainedBags > 0
  ) {
    cashByDeadlinePaise += credit.approvedNetAdvancePaise;
  }

  const shortfallPaise = Math.max(
    runningShortfall,
    Math.max(0, totalDueByDeadlinePaise - cashByDeadlinePaise)
  );
  const cushionPaise = Math.max(0, cashByDeadlinePaise - totalDueByDeadlinePaise);
  const isFeasible = shortfallPaise === 0;

  const retainedInitialGrams = retainedBags * avgGrams;
  const retainedProjectedGrams = Math.round(
    retainedInitialGrams * (1 - input.futureWeightLossBps / 10_000)
  );

  return {
    soldNowBags: clampedSold,
    retainedBags,
    buyerPaysNowPaise,
    prepaidStoragePaise,
    withdrawalStoragePaise,
    cashByDeadlinePaise,
    totalDueByDeadlinePaise,
    shortfallPaise,
    cushionPaise,
    isFeasible,
    retainedInitialGrams,
    retainedProjectedGrams,
    missingOrUncertainSettlement,
    settlementAfterDeadline
  };
}

/**
 * Evaluates total net proceeds (today's sale + future sale of retained bags) at a candidate future quote.
 */
export function computeCombinedNetProceedsAtFutureQuote(
  input: HoldTheHeatInput,
  soldNowBags: number,
  futureQuotePerQtlPaise: Paise,
  overrideWeightLossBps?: Bps,
  overrideAdditionalCarryingPaisePerBag?: Paise
): Paise {
  const totalBags = getTotalBags(input);
  const retainedBags = totalBags - soldNowBags;
  const avgGrams = getAverageBagGrams(input);

  const buyerPaysNow = computeBuyerTotalProceeds(input, soldNowBags);
  const prepaidPerBag = getPrepaidStoragePerBag(input.tariff);
  const withdrawalPerBag = getWithdrawalStoragePerBag(input.tariff);
  const extraCarrying =
    overrideAdditionalCarryingPaisePerBag ??
    input.tariff.additionalCarryingPaisePerBag ??
    0;

  const upfrontRent = retainedBags * prepaidPerBag;
  const nowNet = buyerPaysNow - upfrontRent;

  if (retainedBags <= 0) {
    return nowNet;
  }

  const lossBps = overrideWeightLossBps ?? input.futureWeightLossBps;
  const storedBagGrams = avgGrams * (1 - lossBps / 10_000);
  const qualityFactor = 1 - (input.futureQualityDeductionBps ?? 0) / 10_000;
  const commissionFactor = 1 - input.offer.commissionBps / 10_000;

  const perRetainedNet =
    (storedBagGrams / GRAMS_PER_QUINTAL) *
      futureQuotePerQtlPaise *
      qualityFactor *
      commissionFactor -
    input.offer.handlingPaisePerBag -
    withdrawalPerBag -
    extraCarrying;

  const futureFixed = input.futureFixedChargesPaise ?? 0;
  const futureTotal = retainedBags * perRetainedNet - futureFixed;

  return Math.round(nowNet + futureTotal);
}

/**
 * Solves exact and whole-rupee break-even price per quintal for retaining `totalBags - soldNowBags`.
 * Matches page 8 exact formula and supports future fixed charges & quality deduction `d`.
 */
export function solveBreakEvenPrice(
  input: HoldTheHeatInput,
  soldNowBags: number,
  overrideWeightLossBps?: Bps,
  overrideAdditionalCarryingPaisePerBag?: Paise
): BreakEvenResult | null {
  const totalBags = getTotalBags(input);
  const retainedBags = totalBags - soldNowBags;
  if (retainedBags <= 0) return null;

  const avgGrams = getAverageBagGrams(input);
  const sellAllTodayNetPaise = computeBuyerTotalProceeds(input, totalBags);

  const perBagNow = computeNetBuyerPaysPerBag(input, avgGrams);
  const prepaidPerBag = getPrepaidStoragePerBag(input.tariff);
  const withdrawalPerBag = getWithdrawalStoragePerBag(input.tariff);
  const extraCarrying =
    overrideAdditionalCarryingPaisePerBag ??
    input.tariff.additionalCarryingPaisePerBag ??
    0;

  const lossBps = overrideWeightLossBps ?? input.futureWeightLossBps;
  const storedQtlPerBag = (avgGrams / GRAMS_PER_QUINTAL) * (1 - lossBps / 10_000);
  const qualityFactor = 1 - (input.futureQualityDeductionBps ?? 0) / 10_000;
  const commissionFactor = 1 - input.offer.commissionBps / 10_000;
  const futureFixed = input.futureFixedChargesPaise ?? 0;
  const effectiveFixedPerBag = futureFixed / retainedBags;

  const denominator = storedQtlPerBag * commissionFactor * qualityFactor;
  if (denominator <= 0) return null;

  const numeratorPaise =
    perBagNow +
    input.offer.handlingPaisePerBag +
    prepaidPerBag +
    withdrawalPerBag +
    extraCarrying +
    effectiveFixedPerBag;

  const exactBreakEvenPerQtlPaise = numeratorPaise / denominator;

  // Whole-rupee threshold: first whole-rupee quote >= exact threshold
  const wholeRupeeBreakEven =
    Math.ceil(exactBreakEvenPerQtlPaise / PAISE_PER_RUPEE) * PAISE_PER_RUPEE;

  const pctAboveCurrentOffer =
    input.offer.pricePerQtlPaise > 0
      ? ((exactBreakEvenPerQtlPaise - input.offer.pricePerQtlPaise) /
          input.offer.pricePerQtlPaise) *
        100
      : 0;

  const sampleQuotesRupees = [12000, 14000, 16000, 18000];
  const scenarios = sampleQuotesRupees.map((r) => {
    const qPaise = r * PAISE_PER_RUPEE;
    const total = computeCombinedNetProceedsAtFutureQuote(
      input,
      soldNowBags,
      qPaise,
      overrideWeightLossBps,
      overrideAdditionalCarryingPaisePerBag
    );
    return {
      futureQuotePerQtlPaise: qPaise,
      totalCashAfterCostsPaise: total,
      differenceVsSellAllPaise: total - sellAllTodayNetPaise
    };
  });

  const sensitivityCases: Array<{
    label: string;
    weightLossBps: Bps;
    additionalCarryingPaisePerBag: Paise;
  }> = [
    { label: "0% shrinkage", weightLossBps: 0, additionalCarryingPaisePerBag: 0 },
    {
      label: `${(lossBps / 100).toFixed(1)}% shrinkage (base)`,
      weightLossBps: lossBps,
      additionalCarryingPaisePerBag: extraCarrying
    },
    { label: "5% shrinkage", weightLossBps: 500, additionalCarryingPaisePerBag: 0 },
    {
      label: `${(lossBps / 100).toFixed(1)}% shrinkage + ₹300 carrying`,
      weightLossBps: lossBps,
      additionalCarryingPaisePerBag: 30_000
    }
  ];

  const sensitivities = sensitivityCases.map((sc) => {
    const scStoredQtl = (avgGrams / GRAMS_PER_QUINTAL) * (1 - sc.weightLossBps / 10_000);
    const scDenom = scStoredQtl * commissionFactor * qualityFactor;
    const scNum =
      perBagNow +
      input.offer.handlingPaisePerBag +
      prepaidPerBag +
      withdrawalPerBag +
      sc.additionalCarryingPaisePerBag +
      effectiveFixedPerBag;
    const scExact = scDenom > 0 ? scNum / scDenom : 0;
    return {
      label: sc.label,
      weightLossBps: sc.weightLossBps,
      additionalCarryingPaisePerBag: sc.additionalCarryingPaisePerBag,
      wholeRupeeBreakEvenPerQtlPaise:
        Math.ceil(scExact / PAISE_PER_RUPEE) * PAISE_PER_RUPEE
    };
  });

  return {
    soldNowBags,
    retainedBags,
    exactBreakEvenPerQtlPaise,
    wholeRupeeBreakEvenPerQtlPaise: wholeRupeeBreakEven,
    pctAboveCurrentOffer,
    sellAllTodayNetPaise,
    scenarios,
    sensitivities
  };
}

/**
 * Checks whether a candidate future quote (paise/qtl) passes the break-even test
 * BEFORE settlement rounding (Page 16 threshold boundary rule: ₹14,774 fails, ₹14,775 passes).
 */
export function passesBreakEvenThreshold(
  input: HoldTheHeatInput,
  soldNowBags: number,
  candidateFutureQuotePaise: Paise
): boolean {
  const result = solveBreakEvenPrice(input, soldNowBags);
  if (!result) return true;
  return candidateFutureQuotePaise >= result.exactBreakEvenPerQtlPaise;
}

/**
 * Main HoldTheHeat calculation entrypoint. Pure, deterministic, offline-safe.
 */
export function calculateHoldTheHeat(input: HoldTheHeatInput): HoldTheHeatResult {
  const totalBags = getTotalBags(input);
  const avgGrams = getAverageBagGrams(input);
  const totalInitialGrams = totalBags * avgGrams;
  const netProceedsPerBagNowPaise = computeNetBuyerPaysPerBag(input, avgGrams);
  const sellAllTodayNetPaise = computeBuyerTotalProceeds(input, totalBags);

  const missingWarnings: string[] = [];
  if (!input.offer.settlementDate || input.offer.settlementUncertain) {
    missingWarnings.push(
      "Buyer settlement date is missing or uncertain; sale proceeds cannot be assumed available before the cash deadline."
    );
  }
  if (!input.tariff.facilityName || input.tariff.billingPeriodDays <= 0) {
    missingWarnings.push(
      "Cold-storage billing period or facility details are incomplete; verify before locking a split."
    );
  }

  const allEvaluations: BagSplitEvaluation[] = [];
  let smallestFeasibleEvaluation: BagSplitEvaluation | null = null;

  for (let x = 0; x <= totalBags; x += 1) {
    const ev = evaluateBagSplit(input, x);
    allEvaluations.push(ev);
    if (ev.isFeasible && smallestFeasibleEvaluation === null) {
      smallestFeasibleEvaluation = ev;
    }
  }

  const targetBagsForBreakEven =
    smallestFeasibleEvaluation && smallestFeasibleEvaluation.retainedBags > 0
      ? smallestFeasibleEvaluation.soldNowBags
      : Math.max(0, totalBags - 1);

  const breakEven =
    totalBags > 0 ? solveBreakEvenPrice(input, targetBagsForBreakEven) : null;

  return {
    engineVersion: ENGINE_VERSION,
    inputDigest: computeInputDigest(input),
    totalBags,
    totalInitialGrams,
    netProceedsPerBagNowPaise,
    sellAllTodayNetPaise,
    smallestFeasibleBags: smallestFeasibleEvaluation
      ? smallestFeasibleEvaluation.soldNowBags
      : null,
    smallestFeasibleEvaluation,
    allEvaluations,
    breakEven,
    missingWarnings
  };
}
