import crypto from "crypto";
import { computeInputDigest } from "../hash";
import {
  calculateHoldTheHeat,
  computeBuyerTotalProceeds,
  solveBreakEvenPrice
} from "../holdTheHeat";
import {
  BreakEvenResult,
  ENGINE_VERSION,
  HistoricalSeason,
  HoldTheHeatInput,
  HoldTheHeatResult,
  Paise
} from "../types";
import { detectCalculationOverflow, validateFinancialAssumptions } from "./validation";

export interface DecisionIntegrityRecord {
  decisionId: string;
  lotId: string;
  inputSnapshot: HoldTheHeatInput;
  marketDataVersion: string;
  storageTariffVersion: string;
  algorithmVersion: string;
  simulationSeed: number;
  calculationTimestamp: string;
  resultHash: string;
  integritySignature: string;
  dataFreshness: "current" | "stale_fallback" | "synthetic_demo";
  assumptions: string[];
  stale: boolean;
  result: HoldTheHeatResult;
}

function hmacSign(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}

export function calculateNetSaleSecurely(
  input: HoldTheHeatInput,
  soldBags: number
): Paise {
  validateFinancialAssumptions(input);
  const net = computeBuyerTotalProceeds(input, soldBags);
  detectCalculationOverflow(net, "netSaleProceeds");
  return net;
}

export function calculateBreakEvenSecurely(
  input: HoldTheHeatInput,
  soldBags: number
): BreakEvenResult | null {
  validateFinancialAssumptions(input);
  const be = solveBreakEvenPrice(input, soldBags);
  if (be) {
    detectCalculationOverflow(be.exactBreakEvenPerQtlPaise, "breakEven");
  }
  return be;
}

/**
 * Independently recomputes browser-submitted financial results on the server;
 * never trusts client-supplied profit/split figures.
 */
export function verifyDecisionResult(
  input: HoldTheHeatInput,
  claimedResult?: Partial<HoldTheHeatResult> | null
): { verified: true; trustedResult: HoldTheHeatResult; tampered: boolean } {
  validateFinancialAssumptions(input);
  const trustedResult = calculateHoldTheHeat(input);
  const tampered = Boolean(
    claimedResult &&
      ((claimedResult.sellAllTodayNetPaise !== undefined &&
        claimedResult.sellAllTodayNetPaise !== trustedResult.sellAllTodayNetPaise) ||
        (claimedResult.smallestFeasibleBags !== undefined &&
          claimedResult.smallestFeasibleBags !== trustedResult.smallestFeasibleBags) ||
        (claimedResult.inputDigest !== undefined &&
          claimedResult.inputDigest !== trustedResult.inputDigest))
  );
  return { verified: true, trustedResult, tampered };
}

export function verifyHistoricalDataset(seasons: HistoricalSeason[]): boolean {
  return seasons.every(
    (s) =>
      s.startModalPricePaise > 0 &&
      s.endModalPricePaise > 0 &&
      s.startWindowDate < s.endWindowDate
  );
}

export function preventLookAheadBias(
  seasons: HistoricalSeason[],
  cutoffDateIso: string
): HistoricalSeason[] {
  return seasons.filter((s) => s.endWindowDate <= cutoffDateIso);
}

export function recordDecisionVersion(params: {
  input: HoldTheHeatInput;
  marketDataVersion: string;
  storageTariffVersion: string;
  simulationSeed: number;
  dataFreshness: DecisionIntegrityRecord["dataFreshness"];
  signingSecret?: string;
}): DecisionIntegrityRecord {
  const assumptions = validateFinancialAssumptions(params.input);
  const result = calculateHoldTheHeat(params.input);
  const resultHash = computeInputDigest(result);
  const secret =
    params.signingSecret ??
    process.env.MIRCHIIQ_SIGNING_SECRET ??
    "mirchiiq-local-hmac-dev-only";

  const base = {
    decisionId: `dec-${crypto.randomUUID().slice(0, 12)}`,
    lotId: params.input.lot.lotId,
    inputSnapshot: params.input,
    marketDataVersion: params.marketDataVersion,
    storageTariffVersion: params.storageTariffVersion,
    algorithmVersion: ENGINE_VERSION,
    simulationSeed: params.simulationSeed,
    calculationTimestamp: new Date().toISOString(),
    resultHash,
    dataFreshness: params.dataFreshness,
    assumptions,
    stale: false,
    result
  };

  const integritySignature = hmacSign(
    `${base.decisionId}|${base.lotId}|${base.resultHash}|${base.algorithmVersion}|${base.marketDataVersion}`,
    secret
  );

  return { ...base, integritySignature };
}

export function verifyDecisionSignature(
  record: DecisionIntegrityRecord,
  signingSecret?: string
): boolean {
  const secret =
    signingSecret ??
    process.env.MIRCHIIQ_SIGNING_SECRET ??
    "mirchiiq-local-hmac-dev-only";
  const expected = hmacSign(
    `${record.decisionId}|${record.lotId}|${record.resultHash}|${record.algorithmVersion}|${record.marketDataVersion}`,
    secret
  );
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(record.integritySignature, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b) && computeInputDigest(record.result) === record.resultHash;
}

export function invalidateStaleDecision(
  record: DecisionIntegrityRecord,
  currentMarketVersion: string,
  currentTariffVersion: string
): DecisionIntegrityRecord {
  const isStale =
    record.marketDataVersion !== currentMarketVersion ||
    record.storageTariffVersion !== currentTariffVersion ||
    record.algorithmVersion !== ENGINE_VERSION;
  return { ...record, stale: isStale };
}
