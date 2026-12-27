import { WeatherForecastPoint } from "../types";

export interface MoistureUncertaintyBand {
  estimatedPct: number;
  plusMinusPctPoints: number;
  minPlausiblePct: number;
  maxPlausiblePct: number;
  disclaimer: string;
}

/**
 * Page 6: A 1-point starting moisture error shifts wet-basis moisture by ~3.51 percentage points at 285g.
 */
export function calculateMoistureUncertainty(params: {
  initialNetGrams: number;
  currentNetGrams: number;
  initialMoisturePct: number;
  startErrorPctPoints?: number;
}): MoistureUncertaintyBand {
  const delta = params.startErrorPctPoints ?? 1.0;
  const calc = (startPct: number) => {
    const solids = params.initialNetGrams * (1 - startPct / 100);
    return Number(((1 - solids / params.currentNetGrams) * 100).toFixed(2));
  };
  const mid = calc(params.initialMoisturePct);
  const low = calc(params.initialMoisturePct - delta);
  const high = calc(params.initialMoisturePct + delta);
  const spread = Number((Math.max(Math.abs(high - mid), Math.abs(mid - low))).toFixed(2));

  return {
    estimatedPct: mid,
    plusMinusPctPoints: spread,
    minPlausiblePct: Math.min(low, high),
    maxPlausiblePct: Math.max(low, high),
    disclaimer:
      "Software estimate only; not a lab test, food-safety certificate, or aflatoxin check."
  };
}

export function validateAlertThresholds(params: {
  rainProbabilityThresholdPct: number;
  yardCoverMinutes: number;
}): boolean {
  return (
    params.rainProbabilityThresholdPct >= 10 &&
    params.rainProbabilityThresholdPct <= 95 &&
    params.yardCoverMinutes >= 5 &&
    params.yardCoverMinutes <= 240
  );
}

export function deduplicateWeatherAlerts(
  alerts: Array<{ batchId: string; windowUtc: string; message: string }>
): Array<{ batchId: string; windowUtc: string; message: string }> {
  const seen = new Set<string>();
  return alerts.filter((a) => {
    const key = `${a.batchId}:${a.windowUtc}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function expireOutdatedAlerts(
  points: WeatherForecastPoint[],
  nowUtcIso = new Date().toISOString()
): WeatherForecastPoint[] {
  const nowMs = Date.parse(nowUtcIso);
  return points.filter((p) => Date.parse(p.expiresAtUtc) >= nowMs);
}

export function recordMeasurementProvenance(params: {
  sourceKind: "grower_observation" | "instrument_meter" | "software_estimate" | "lab_report";
  valueSummary: string;
}): {
  sourceKind: string;
  valueSummary: string;
  isLabGrade: boolean;
  aflatoxinCovered: boolean;
} {
  return {
    sourceKind: params.sourceKind,
    valueSummary: params.valueSummary,
    isLabGrade: params.sourceKind === "lab_report",
    aflatoxinCovered: params.sourceKind === "lab_report"
  };
}
