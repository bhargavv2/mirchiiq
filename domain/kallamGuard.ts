import {
  DryingEstimateResult,
  DryingSeriesInput,
  WeatherAdvisoryResult,
  WeatherForecastPoint
} from "./types";

export function classifyEnamReferenceBand(
  moisturePct: number | null
): DryingEstimateResult["enamReferenceBand"] {
  if (moisturePct === null || !Number.isFinite(moisturePct)) {
    return "unavailable";
  }
  if (moisturePct <= 10.0) return "up_to_10";
  if (moisturePct <= 10.5) return "10_1_to_10_5";
  if (moisturePct <= 11.0) return "10_6_to_11";
  return "above_11";
}

/**
 * Page 6: Wet-basis drying moisture estimation with strict physical & conflict guards.
 * Dry solids = initial net weight * (1 - initial moisture fraction).
 * Current moisture = 1 - dry solids / current net weight.
 * Never claims food safety or export eligibility; suspends on sample swap or solids > weight.
 */
export function evaluateDryingSeries(series: DryingSeriesInput): DryingEstimateResult {
  const reasons: string[] = [];

  if (series.readings.length === 0) {
    return {
      seriesId: series.seriesId,
      status: "weight_change_only",
      initialNetGrams: null,
      latestNetGrams: null,
      weightLossGrams: null,
      weightLossPct: null,
      drySolidsGrams: null,
      estimatedMoisturePct: null,
      enamReferenceBand: "unavailable",
      isFoodSafetyProof: false,
      isExportEligibilityProof: false,
      aflatoxinTested: false,
      reasons: ["No tray readings recorded yet."]
    };
  }

  const ordered = [...series.readings].sort((a, b) =>
    a.capturedAtUtc.localeCompare(b.capturedAtUtc)
  );
  const first = ordered[0];
  const latest = ordered[ordered.length - 1];

  const initialNetGrams = first.netGrams;
  const latestNetGrams = latest.netGrams;
  const weightLossGrams = initialNetGrams - latestNetGrams;
  const weightLossPct =
    initialNetGrams > 0 ? Number(((weightLossGrams / initialNetGrams) * 100).toFixed(2)) : null;

  const hasSampleSwapOrRemoval = ordered.some(
    (r) => Boolean(r.sampleSwapped) || Boolean(r.materialRemoved)
  );

  if (hasSampleSwapOrRemoval) {
    reasons.push(
      "Sample replacement or material removal was logged. Start a new series; estimation is suspended."
    );
    return {
      seriesId: series.seriesId,
      status: "suspended_conflict",
      initialNetGrams,
      latestNetGrams,
      weightLossGrams,
      weightLossPct,
      drySolidsGrams: null,
      estimatedMoisturePct: null,
      enamReferenceBand: "unavailable",
      isFoodSafetyProof: false,
      isExportEligibilityProof: false,
      aflatoxinTested: false,
      reasons
    };
  }

  if (
    series.initialMoisturePct === null ||
    series.initialMoistureMethod === "unknown" ||
    !Number.isFinite(series.initialMoisturePct) ||
    series.initialMoisturePct <= 0 ||
    series.initialMoisturePct >= 95
  ) {
    reasons.push(
      "No reliable starting moisture reading; showing weight change only. Do not infer grade."
    );
    return {
      seriesId: series.seriesId,
      status: "weight_change_only",
      initialNetGrams,
      latestNetGrams,
      weightLossGrams,
      weightLossPct,
      drySolidsGrams: null,
      estimatedMoisturePct: null,
      enamReferenceBand: "unavailable",
      isFoodSafetyProof: false,
      isExportEligibilityProof: false,
      aflatoxinTested: false,
      reasons
    };
  }

  const drySolidsGrams =
    initialNetGrams * (1 - series.initialMoisturePct / 100);

  if (latestNetGrams <= 0 || drySolidsGrams > latestNetGrams) {
    reasons.push(
      `Inferred dry solids (${drySolidsGrams.toFixed(1)} g) exceed current net weight (${latestNetGrams} g). Estimate rejected.`
    );
    return {
      seriesId: series.seriesId,
      status: "rejected_solids_exceed_weight",
      initialNetGrams,
      latestNetGrams,
      weightLossGrams,
      weightLossPct,
      drySolidsGrams: Number(drySolidsGrams.toFixed(2)),
      estimatedMoisturePct: null,
      enamReferenceBand: "unavailable",
      isFoodSafetyProof: false,
      isExportEligibilityProof: false,
      aflatoxinTested: false,
      reasons
    };
  }

  const estimatedMoisturePct = Number(
    ((1 - drySolidsGrams / latestNetGrams) * 100).toFixed(2)
  );

  if (ordered.some((r) => Boolean(r.rewettingLogged))) {
    reasons.push("Rewetting event logged during this series; inspect pods directly.");
  }
  if (ordered.some((r) => Boolean(r.spillLogged))) {
    reasons.push("Spill event logged; tray estimate may drift from whole-yard moisture.");
  }
  reasons.push(
    "A single tray may not represent the whole yard. No tray reading detects aflatoxin; laboratory testing requires separate documentation."
  );

  return {
    seriesId: series.seriesId,
    status: "valid_estimate",
    initialNetGrams,
    latestNetGrams,
    weightLossGrams,
    weightLossPct,
    drySolidsGrams: Number(drySolidsGrams.toFixed(2)),
    estimatedMoisturePct,
    enamReferenceBand: classifyEnamReferenceBand(estimatedMoisturePct),
    isFoodSafetyProof: false,
    isExportEligibilityProof: false,
    aflatoxinTested: false,
    reasons
  };
}

/**
 * Formats a UTC ISO timestamp in IST (Asia/Kolkata, UTC+05:30).
 */
export function formatUtcToIstLabel(utcIso: string): string {
  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) return "Invalid time";
  const formatter = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });
  return `${formatter.format(date)} IST`;
}

/**
 * Evaluates cached weather forecast points against current time & yard-cover lead time.
 * Never converts expired or missing forecasts into 0% rain.
 */
export function evaluateWeatherAdvisory(
  points: WeatherForecastPoint[],
  nowUtcIso: string,
  yardCoverMinutes: number,
  options?: {
    provider?: string;
    attributionRequired?: string;
    isNonCommercialHostedTier?: boolean;
    rainProbabilityThresholdPct?: number;
  }
): WeatherAdvisoryResult {
  const provider = options?.provider ?? "Open-Meteo";
  const attributionRequired =
    options?.attributionRequired ?? "Weather data by Open-Meteo.com (CC BY 4.0)";
  const isNonCommercialHostedTier = options?.isNonCommercialHostedTier ?? true;
  const threshold = options?.rainProbabilityThresholdPct ?? 40;

  if (!points || points.length === 0) {
    return {
      status: "unavailable_missing",
      provider,
      attributionRequired,
      isNonCommercialHostedTier,
      yardCoverMinutes,
      maxRainProbabilityPct: null,
      alertRecommended: false,
      nextRainWindowIst: null,
      modelUpdatedIst: null,
      points: [],
      advisoryNote:
        "Forecast unavailable. Never assume zero rain when forecast data is missing."
    };
  }

  const nowMs = Date.parse(nowUtcIso);
  const validPoints = points.filter((p) => Date.parse(p.expiresAtUtc) >= nowMs);

  if (validPoints.length === 0) {
    return {
      status: "unavailable_expired",
      provider,
      attributionRequired,
      isNonCommercialHostedTier,
      yardCoverMinutes,
      maxRainProbabilityPct: null,
      alertRecommended: false,
      nextRainWindowIst: null,
      modelUpdatedIst: formatUtcToIstLabel(points[0].modelUpdatedUtc),
      points: [],
      advisoryNote:
        "Cached forecast is expired. Refresh before relying on drying yard alerts; never treat expired data as zero rain."
    };
  }

  const maxRainProbabilityPct = Math.max(
    ...validPoints.map((p) => p.rainProbabilityPct)
  );
  const firstRisk = validPoints.find(
    (p) => p.rainProbabilityPct >= threshold || p.precipitationMm >= 0.5
  );

  return {
    status: "available",
    provider,
    attributionRequired,
    isNonCommercialHostedTier,
    yardCoverMinutes,
    maxRainProbabilityPct,
    alertRecommended: Boolean(firstRisk),
    nextRainWindowIst: firstRisk ? firstRisk.hourIst : null,
    modelUpdatedIst: formatUtcToIstLabel(validPoints[0].modelUpdatedUtc),
    points: validPoints,
    advisoryNote: firstRisk
      ? `Advisory only: rain risk (${firstRisk.rainProbabilityPct}%) around ${firstRisk.hourIst}. Allow ${yardCoverMinutes} min to cover yard.`
      : `Advisory only: max rain probability ${maxRainProbabilityPct}% in current window. Log whether rain actually occurred.`
  };
}
