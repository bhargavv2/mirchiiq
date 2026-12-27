import {
  computeCombinedNetProceedsAtFutureQuote,
  evaluateBagSplit
} from "./holdTheHeat";
import {
  DecisionScienceResult,
  ENGINE_VERSION,
  HistoricalSeason,
  HoldTheHeatInput,
  Paise
} from "./types";

/**
 * Deterministic seeded PRNG (Mulberry32) so simulations reproduce identically
 * across browser Web Workers and server recalculations.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function medianPaise(sortedAsc: Paise[]): Paise {
  if (sortedAsc.length === 0) return 0;
  const mid = Math.floor(sortedAsc.length / 2);
  if (sortedAsc.length % 2 === 1) return sortedAsc[mid];
  return Math.round((sortedAsc[mid - 1] + sortedAsc[mid]) / 2);
}

/**
 * Filters historical seasons to those strictly matching market, commodity, variety, grade,
 * and having valid positive start and end observations.
 */
export function filterMatchedSeasons(
  seasons: HistoricalSeason[],
  criteria: {
    market: string;
    commodity: string;
    variety: string;
    grade: string;
  }
): { matched: HistoricalSeason[]; exclusions: string[] } {
  const matched: HistoricalSeason[] = [];
  const exclusions: string[] = [];

  for (const s of seasons) {
    if (s.market.toLowerCase() !== criteria.market.toLowerCase()) {
      exclusions.push(`${s.seasonLabel}: excluded (market ${s.market} != ${criteria.market})`);
      continue;
    }
    if (s.commodity.toLowerCase() !== criteria.commodity.toLowerCase()) {
      exclusions.push(`${s.seasonLabel}: excluded (commodity ${s.commodity})`);
      continue;
    }
    if (s.variety.toLowerCase() !== criteria.variety.toLowerCase()) {
      exclusions.push(`${s.seasonLabel}: excluded (variety ${s.variety} != ${criteria.variety})`);
      continue;
    }
    if (s.grade.toLowerCase() !== criteria.grade.toLowerCase()) {
      exclusions.push(`${s.seasonLabel}: excluded (grade ${s.grade} != ${criteria.grade})`);
      continue;
    }
    if (s.startModalPricePaise <= 0 || s.endModalPricePaise <= 0) {
      exclusions.push(`${s.seasonLabel}: excluded (missing start or end observation)`);
      continue;
    }
    matched.push(s);
  }

  return { matched, exclusions };
}

/**
 * Page 10: Evidence-gated Decision Science engine.
 * - Fewer than 5 matched years => refuses to publish historical odds; deterministic fallback only.
 * - 5+ matched years => resamples intact seasons with a recorded seed, preserves offer gap,
 *   evaluates every whole-bag split on the SAME sampled paths, and ranks by:
 *   1) feasible deadline miss rate <= farmer limit
 *   2) higher median proceeds
 *   3) higher worst-observed outcome (smaller downside)
 *   4) fewer transactions
 */
export function runDecisionScience(params: {
  input: HoldTheHeatInput;
  seasons: HistoricalSeason[];
  marketCriteria: {
    market: string;
    commodity: string;
    variety: string;
    grade: string;
  };
  seed?: number;
  simulationCount?: number;
  maxDeadlineMissRate?: number;
  gapPreservationMode?: "constant_ratio" | "constant_rupee_diff";
}): DecisionScienceResult {
  const seed = params.seed ?? 20261228;
  const simCount = params.simulationCount ?? 1000;
  const maxMissRate = params.maxDeadlineMissRate ?? 0;
  const gapMode = params.gapPreservationMode ?? "constant_ratio";

  const { matched, exclusions } = filterMatchedSeasons(
    params.seasons,
    params.marketCriteria
  );

  const rankingRuleSummary =
    "Filter by deadline miss-rate limit -> higher median proceeds -> smaller worst-case downside -> fewer transactions.";

  if (matched.length < 5) {
    // Deterministic fallback: evaluate splits against current offer only; publish NO odds.
    const totalBags = params.input.lot.bagCount;
    const deterministicSplits = [];
    for (let x = 0; x <= totalBags; x += 1) {
      const ev = evaluateBagSplit(params.input, x);
      const totalProceeds = computeCombinedNetProceedsAtFutureQuote(
        params.input,
        x,
        params.input.offer.pricePerQtlPaise
      );
      const txCount = x === 0 || x === totalBags ? 1 : 2;
      deterministicSplits.push({
        soldNowBags: x,
        retainedBags: totalBags - x,
        transactionCount: txCount,
        deadlineMissRate: ev.isFeasible ? 0 : 1,
        medianTotalProceedsPaise: totalProceeds,
        worstTotalProceedsPaise: totalProceeds,
        maxShortfallPaise: ev.shortfallPaise,
        feasibleUnderLimit: ev.isFeasible
      });
    }

    const feasible = deterministicSplits.filter((s) => s.feasibleUnderLimit);
    const minFundingGap =
      feasible.length === 0 && deterministicSplits.length > 0
        ? Math.min(...deterministicSplits.map((s) => s.maxShortfallPaise))
        : null;

    deterministicSplits.sort((a, b) => {
      if (a.feasibleUnderLimit !== b.feasibleUnderLimit) {
        return a.feasibleUnderLimit ? -1 : 1;
      }
      if (b.medianTotalProceedsPaise !== a.medianTotalProceedsPaise) {
        return b.medianTotalProceedsPaise - a.medianTotalProceedsPaise;
      }
      if (b.worstTotalProceedsPaise !== a.worstTotalProceedsPaise) {
        return b.worstTotalProceedsPaise - a.worstTotalProceedsPaise;
      }
      return a.transactionCount - b.transactionCount;
    });

    return {
      engineVersion: ENGINE_VERSION,
      seed,
      evidenceStatus: "insufficient_history",
      matchedSeasonCount: matched.length,
      uniqueUnderlyingSeasons: matched.length,
      simulatedPathCount: 0,
      publishedOddsAllowed: false,
      gapPreservationMode: gapMode,
      rankingRuleSummary,
      fundingGapIfAllFailPaise: minFundingGap,
      rankedSplits: deterministicSplits,
      representativePaths: [],
      exclusions: [
        ...exclusions,
        `Only ${matched.length} matched season(s) available (minimum 5 required for historical odds). Showing deterministic cost arithmetic only.`
      ]
    };
  }

  // Resample intact seasons using the recorded seed
  const rng = createSeededRng(seed);
  const sampledFuturePrices: Paise[] = [];
  for (let i = 0; i < simCount; i += 1) {
    const idx = Math.floor(rng() * matched.length);
    const season = matched[idx];
    if (gapMode === "constant_ratio") {
      const ratio = season.endModalPricePaise / season.startModalPricePaise;
      sampledFuturePrices.push(Math.round(params.input.offer.pricePerQtlPaise * ratio));
    } else {
      const diff = season.endModalPricePaise - season.startModalPricePaise;
      sampledFuturePrices.push(Math.max(100, params.input.offer.pricePerQtlPaise + diff));
    }
  }

  const representativePaths = matched.map((s) => {
    const ratio = Number((s.endModalPricePaise / s.startModalPricePaise).toFixed(4));
    const projected =
      gapMode === "constant_ratio"
        ? Math.round(params.input.offer.pricePerQtlPaise * ratio)
        : Math.max(
            100,
            params.input.offer.pricePerQtlPaise + (s.endModalPricePaise - s.startModalPricePaise)
          );
    return {
      seasonLabel: s.seasonLabel,
      ratio,
      projectedPricePerQtlPaise: projected
    };
  });

  const totalBags = params.input.lot.bagCount;
  const rankedSplits = [];

  for (let x = 0; x <= totalBags; x += 1) {
    const ev = evaluateBagSplit(params.input, x);
    const deadlineMissRate = ev.isFeasible ? 0 : 1;
    const pathProceeds = sampledFuturePrices.map((p) =>
      computeCombinedNetProceedsAtFutureQuote(params.input, x, p)
    );
    pathProceeds.sort((a, b) => a - b);

    const txCount = x === 0 || x === totalBags ? 1 : 2;
    rankedSplits.push({
      soldNowBags: x,
      retainedBags: totalBags - x,
      transactionCount: txCount,
      deadlineMissRate,
      medianTotalProceedsPaise: medianPaise(pathProceeds),
      worstTotalProceedsPaise: pathProceeds[0] ?? 0,
      maxShortfallPaise: ev.shortfallPaise,
      feasibleUnderLimit: deadlineMissRate <= maxMissRate
    });
  }

  const feasible = rankedSplits.filter((s) => s.feasibleUnderLimit);
  const minFundingGap =
    feasible.length === 0 && rankedSplits.length > 0
      ? Math.min(...rankedSplits.map((s) => s.maxShortfallPaise))
      : null;

  rankedSplits.sort((a, b) => {
    if (a.feasibleUnderLimit !== b.feasibleUnderLimit) {
      return a.feasibleUnderLimit ? -1 : 1;
    }
    if (b.medianTotalProceedsPaise !== a.medianTotalProceedsPaise) {
      return b.medianTotalProceedsPaise - a.medianTotalProceedsPaise;
    }
    if (b.worstTotalProceedsPaise !== a.worstTotalProceedsPaise) {
      return b.worstTotalProceedsPaise - a.worstTotalProceedsPaise;
    }
    return a.transactionCount - b.transactionCount;
  });

  return {
    engineVersion: ENGINE_VERSION,
    seed,
    evidenceStatus: "historical_simulation_ready",
    matchedSeasonCount: matched.length,
    uniqueUnderlyingSeasons: matched.length,
    simulatedPathCount: simCount,
    publishedOddsAllowed: true,
    gapPreservationMode: gapMode,
    rankingRuleSummary,
    fundingGapIfAllFailPaise: minFundingGap,
    rankedSplits,
    representativePaths,
    exclusions
  };
}

export interface BacktestStepResult {
  heldOutSeason: string;
  chosenSoldNowBags: number;
  chosenProceedsPaise: Paise;
  sellAllProceedsPaise: Paise;
  halfSplitProceedsPaise: Paise;
  gainVsSellAllPaise: Paise;
}

/**
 * Page 10: Walk-forward backtest. For each season >= 5 prior matched seasons,
 * freeze earlier data, choose once, and score on the held-out season.
 */
export function runWalkForwardBacktest(params: {
  input: HoldTheHeatInput;
  orderedSeasons: HistoricalSeason[];
  marketCriteria: {
    market: string;
    commodity: string;
    variety: string;
    grade: string;
  };
  seed?: number;
}): BacktestStepResult[] {
  const results: BacktestStepResult[] = [];
  const totalBags = params.input.lot.bagCount;
  const halfBags = Math.ceil(totalBags / 2);

  for (let idx = 5; idx < params.orderedSeasons.length; idx += 1) {
    const prior = params.orderedSeasons.slice(0, idx);
    const heldOut = params.orderedSeasons[idx];
    const sim = runDecisionScience({
      input: params.input,
      seasons: prior,
      marketCriteria: params.marketCriteria,
      seed: (params.seed ?? 20261228) + idx
    });
    const best = sim.rankedSplits[0];
    if (!best) continue;

    const ratio = heldOut.endModalPricePaise / heldOut.startModalPricePaise;
    const realizedFuturePrice = Math.round(params.input.offer.pricePerQtlPaise * ratio);

    const chosenProceedsPaise = computeCombinedNetProceedsAtFutureQuote(
      params.input,
      best.soldNowBags,
      realizedFuturePrice
    );
    const sellAllProceedsPaise = computeCombinedNetProceedsAtFutureQuote(
      params.input,
      totalBags,
      realizedFuturePrice
    );
    const halfSplitProceedsPaise = computeCombinedNetProceedsAtFutureQuote(
      params.input,
      halfBags,
      realizedFuturePrice
    );

    results.push({
      heldOutSeason: heldOut.seasonLabel,
      chosenSoldNowBags: best.soldNowBags,
      chosenProceedsPaise,
      sellAllProceedsPaise,
      halfSplitProceedsPaise,
      gainVsSellAllPaise: chosenProceedsPaise - sellAllProceedsPaise
    });
  }

  return results;
}
