import {
  calculateHoldTheHeat,
  evaluateDatedCreditTimeline,
  runDecisionScience
} from "../domain";
import type {
  CreditTerms,
  DecisionScienceResult,
  HistoricalSeason,
  HoldTheHeatInput,
  HoldTheHeatResult
} from "../domain";

export interface WorkerCalculationRequest {
  requestId: number;
  input: HoldTheHeatInput;
  seasons: HistoricalSeason[];
  marketCriteria: {
    market: string;
    commodity: string;
    variety: string;
    grade: string;
  };
  seed: number;
  maxDeadlineMissRate: number;
  gapPreservationMode: "constant_ratio" | "constant_rupee_diff";
}

export interface WorkerCalculationResponse {
  requestId: number;
  holdTheHeat: HoldTheHeatResult;
  decisionScience: DecisionScienceResult;
  creditTimeline: ReturnType<typeof evaluateDatedCreditTimeline> | null;
}

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = (event: MessageEvent<WorkerCalculationRequest>) => {
  const payload = event.data;
  const holdTheHeat = calculateHoldTheHeat(payload.input);
  const decisionScience = runDecisionScience({
    input: payload.input,
    seasons: payload.seasons,
    marketCriteria: payload.marketCriteria,
    seed: payload.seed,
    simulationCount: 1000,
    maxDeadlineMissRate: payload.maxDeadlineMissRate,
    gapPreservationMode: payload.gapPreservationMode
  });

  let creditTimeline: ReturnType<typeof evaluateDatedCreditTimeline> | null = null;
  const credit: CreditTerms | undefined = payload.input.credit;
  if (credit && credit.enabled && holdTheHeat.smallestFeasibleEvaluation) {
    creditTimeline = evaluateDatedCreditTimeline({
      openingCashPaise: payload.input.availableCashPaise,
      settledSales: [
        {
          date: payload.input.offer.settlementDate ?? payload.input.offer.saleDate,
          netProceedsPaise: holdTheHeat.smallestFeasibleEvaluation.buyerPaysNowPaise,
          label: `Immediate sale (${holdTheHeat.smallestFeasibleEvaluation.soldNowBags} bags)`
        }
      ],
      prepaidChargesPaise:
        holdTheHeat.smallestFeasibleEvaluation.prepaidStoragePaise > 0
          ? {
              date: payload.input.offer.saleDate,
              amountPaise: holdTheHeat.smallestFeasibleEvaluation.prepaidStoragePaise,
              label: "Prepaid storage rent"
            }
          : null,
      obligations: payload.input.obligations,
      credit
    });
  }

  const response: WorkerCalculationResponse = {
    requestId: payload.requestId,
    holdTheHeat,
    decisionScience,
    creditTimeline
  };

  ctx.postMessage(response);
};
