import {
  DEMO_WEATHER_POINTS_FIXTURE,
  evaluateWeatherAdvisory,
  formatUtcToIstLabel,
  WeatherAdvisoryResult,
  WeatherForecastPoint
} from "@/domain";
import { validateProviderDomain } from "@/security";

interface CachedWeather {
  locationKey: string;
  fetchedAtMs: number;
  points: WeatherForecastPoint[];
}

const weatherCache = new Map<string, CachedWeather>();
const CACHE_TTL_MS = 30 * 60 * 1000;

/**
 * Fetches live Open-Meteo hourly forecast in UTC and converts to IST.
 * Fails safely: if Open-Meteo fails or times out, returns `unavailable_missing`
 * and NEVER substitutes synthetic demo weather as a live advisory.
 */
export async function getGunturWeatherAdvisory(params?: {
  lat?: number;
  lon?: number;
  yardCoverMinutes?: number;
  simulateExpired?: boolean;
}): Promise<WeatherAdvisoryResult> {
  const lat = Number((params?.lat ?? 16.3067).toFixed(2));
  const lon = Number((params?.lon ?? 80.4365).toFixed(2));
  const yardCoverMinutes = params?.yardCoverMinutes ?? 30;
  const locationKey = `${lat},${lon}`;
  const nowIso = new Date().toISOString();

  if (params?.simulateExpired) {
    const expiredPoints: WeatherForecastPoint[] = DEMO_WEATHER_POINTS_FIXTURE.map((p) => ({
      ...p,
      expiresAtUtc: "2020-01-01T00:00:00Z"
    }));
    return evaluateWeatherAdvisory(expiredPoints, nowIso, yardCoverMinutes);
  }

  const cached = weatherCache.get(locationKey);
  if (cached && Date.now() - cached.fetchedAtMs < CACHE_TTL_MS) {
    return evaluateWeatherAdvisory(cached.points, nowIso, yardCoverMinutes);
  }

  const rawUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=precipitation,precipitation_probability&timezone=UTC&forecast_days=1`;
  const validatedUrl = validateProviderDomain(rawUrl);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(validatedUrl.toString(), {
        signal: controller.signal,
        cache: "no-store"
      });
      clearTimeout(timer);

      if (res.ok) {
        const data = (await res.json()) as {
          hourly?: {
            time?: string[];
            precipitation?: number[];
            precipitation_probability?: number[];
          };
        };
        const times = data.hourly?.time ?? [];
        const precs = data.hourly?.precipitation ?? [];
        const probs = data.hourly?.precipitation_probability ?? [];
        const modelUpdatedUtc = new Date().toISOString();
        const expiresAtUtc = new Date(Date.now() + 3 * 3600 * 1000).toISOString();

        const points: WeatherForecastPoint[] = times.slice(0, 12).map((t, i) => {
          const utcIso = t.endsWith("Z") ? t : `${t}:00Z`;
          return {
            hourUtc: utcIso,
            hourIst: formatUtcToIstLabel(utcIso),
            precipitationMm: Number(precs[i] ?? 0),
            rainProbabilityPct: Number(probs[i] ?? 0),
            modelUpdatedUtc,
            expiresAtUtc
          };
        });

        if (points.length > 0) {
          weatherCache.set(locationKey, {
            locationKey,
            fetchedAtMs: Date.now(),
            points
          });
          return evaluateWeatherAdvisory(points, nowIso, yardCoverMinutes);
        }
      }
    } catch {
      // bounded retry
    }
  }

  // Fail safely: return unavailable_missing rather than synthetic weather
  return evaluateWeatherAdvisory([], nowIso, yardCoverMinutes, {
    provider: "Open-Meteo",
    attributionRequired:
      "Weather data by Open-Meteo.com (CC BY 4.0; non-commercial hosted tier)",
    isNonCommercialHostedTier: true
  });
}
