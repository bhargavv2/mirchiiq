import { DryingReading, WeatherForecastPoint } from "../types";

const TRUSTED_WEATHER_PROVIDERS = new Set([
  "Open-Meteo",
  "Open-Meteo (Offline Fixture Preview)",
  "IMD"
]);

export function validateWeatherSource(provider: string): boolean {
  return TRUSTED_WEATHER_PROVIDERS.has(provider);
}

export function validateWeatherFreshness(
  expiresAtUtc: string,
  nowUtcIso = new Date().toISOString()
): boolean {
  return Date.parse(expiresAtUtc) >= Date.parse(nowUtcIso);
}

export function validateForecastResponse(points: WeatherForecastPoint[]): boolean {
  if (!Array.isArray(points) || points.length === 0) return false;
  return points.every(
    (p) =>
      Number.isFinite(p.precipitationMm) &&
      p.precipitationMm >= 0 &&
      Number.isFinite(p.rainProbabilityPct) &&
      p.rainProbabilityPct >= 0 &&
      p.rainProbabilityPct <= 100 &&
      !Number.isNaN(Date.parse(p.hourUtc))
  );
}

export function validateLocationConsent(hasWeatherLocationConsent: boolean): boolean {
  return hasWeatherLocationConsent;
}

export function validateSampleWeight(tareGrams: number, grossGrams: number): {
  valid: boolean;
  netGrams: number;
  reason?: string;
} {
  if (tareGrams < 0 || grossGrams <= 0 || grossGrams <= tareGrams) {
    return {
      valid: false,
      netGrams: 0,
      reason: "Gross weight must exceed tray tare weight."
    };
  }
  const netGrams = Math.round(grossGrams - tareGrams);
  if (netGrams > 50_000) {
    return {
      valid: false,
      netGrams,
      reason: "Tray net sample exceeds 50 kg limit."
    };
  }
  return { valid: true, netGrams };
}

export function validateMoistureRange(moisturePct: number): boolean {
  return Number.isFinite(moisturePct) && moisturePct >= 2 && moisturePct <= 90;
}

export function detectInconsistentReadings(readings: DryingReading[]): string[] {
  const flags: string[] = [];
  const ordered = [...readings].sort((a, b) =>
    a.capturedAtUtc.localeCompare(b.capturedAtUtc)
  );
  for (let i = 1; i < ordered.length; i += 1) {
    const prev = ordered[i - 1];
    const curr = ordered[i];
    if (curr.netGrams > prev.netGrams * 1.05 && !curr.rewettingLogged) {
      flags.push(
        `Reading ${curr.readingId}: net weight increased without a rewetting event logged.`
      );
    }
    if (curr.sampleSwapped || curr.materialRemoved) {
      flags.push(`Reading ${curr.readingId}: sample swap/removal flagged.`);
    }
  }
  return flags;
}

export function verifyCalibrationRecord(params: {
  meterId: string;
  calibratedAtUtc: string;
  maxAgeDays?: number;
}): boolean {
  const ageDays = (Date.now() - Date.parse(params.calibratedAtUtc)) / 86_400_000;
  return (
    params.meterId.trim().length > 0 &&
    Number.isFinite(ageDays) &&
    ageDays >= 0 &&
    ageDays <= (params.maxAgeDays ?? 180)
  );
}
