import {
  ChilliLocationHub,
  DEMO_WEATHER_POINTS_FIXTURE,
  evaluateWeatherAdvisory,
  formatUtcToIstLabel,
  WeatherAdvisoryResult,
  WeatherCurrentConditions,
  WeatherForecastPoint
} from "@/domain";
import { validateProviderDomain } from "@/security";
import { loadLocationHubs } from "./marketDataLoader";

interface CachedWeather {
  locationKey: string;
  locationLabel: string;
  lat: number;
  lon: number;
  fetchedAtMs: number;
  fetchedAtUtc: string;
  currentConditions: WeatherCurrentConditions | null;
  points: WeatherForecastPoint[];
}

const weatherCache = new Map<string, CachedWeather>();
const inflightWeatherFetches = new Map<
  string,
  Promise<{
    locationLabel: string;
    lat: number;
    lon: number;
    fetchedAtUtc: string;
    currentConditions: WeatherCurrentConditions | null;
    points: WeatherForecastPoint[];
  } | null>
>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes for continuous live yard monitoring

/**
 * Fetches live Open-Meteo current conditions + 24h hourly forecast in UTC -> IST.
 * Supports Guntur, Palnadu, Khammam, Warangal, and Byadgi chilli hubs.
 * Fails safely: if Open-Meteo fails or expires, returns `unavailable_missing` /
 * `unavailable_expired` and NEVER substitutes synthetic demo weather as live.
 */
export async function getGunturWeatherAdvisory(params?: {
  locationId?: string | null;
  lat?: number;
  lon?: number;
  yardCoverMinutes?: number;
  simulateExpired?: boolean;
  forceRefresh?: boolean;
}): Promise<WeatherAdvisoryResult> {
  const hubs: ChilliLocationHub[] = loadLocationHubs();
  const matchedHub = params?.locationId
    ? hubs.find((h) => h.locationId === params.locationId)
    : undefined;

  const lat = Number(
    (params?.lat ?? matchedHub?.lat ?? 16.299).toFixed(4)
  );
  const lon = Number(
    (params?.lon ?? matchedHub?.lon ?? 80.4365).toFixed(4)
  );
  const locationLabel = matchedHub
    ? `${matchedHub.mandalOrMarket}, ${matchedHub.district}`
    : lat === 16.299 && lon === 80.4365
      ? "Guntur Mirchi Yard (AMC), Guntur"
      : `${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E`;

  const yardCoverMinutes = params?.yardCoverMinutes ?? 30;
  const locationKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const nowIso = new Date().toISOString();

  if (params?.simulateExpired) {
    const expiredPoints: WeatherForecastPoint[] = DEMO_WEATHER_POINTS_FIXTURE.map(
      (p) => ({
        ...p,
        expiresAtUtc: "2020-01-01T00:00:00Z"
      })
    );
    return {
      ...evaluateWeatherAdvisory(expiredPoints, nowIso, yardCoverMinutes),
      locationLabel,
      coordinates: { lat, lon },
      availableLocations: hubs,
      currentConditions: null,
      fetchedAtUtc: nowIso
    };
  }

  const cached = weatherCache.get(locationKey);
  if (
    !params?.forceRefresh &&
    cached &&
    Date.now() - cached.fetchedAtMs < CACHE_TTL_MS
  ) {
    return {
      ...evaluateWeatherAdvisory(cached.points, nowIso, yardCoverMinutes),
      locationLabel: cached.locationLabel,
      coordinates: { lat: cached.lat, lon: cached.lon },
      availableLocations: hubs,
      currentConditions: cached.currentConditions,
      fetchedAtUtc: cached.fetchedAtUtc
    };
  }

  const rawUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m&hourly=temperature_2m,relative_humidity_2m,precipitation,precipitation_probability,wind_speed_10m&timezone=UTC&forecast_days=2`;
  const validatedUrl = validateProviderDomain(rawUrl);

  let fetchTask = inflightWeatherFetches.get(locationKey);
  if (!fetchTask) {
    fetchTask = (async () => {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 4000);
          const res = await fetch(validatedUrl.toString(), {
            signal: controller.signal,
            cache: "no-store"
          });
          clearTimeout(timer);

          if (res.ok) {
            const data = (await res.json()) as {
              current?: {
                time?: string;
                temperature_2m?: number;
                relative_humidity_2m?: number;
                precipitation?: number;
                wind_speed_10m?: number;
              };
              hourly?: {
                time?: string[];
                temperature_2m?: number[];
                relative_humidity_2m?: number[];
                precipitation?: number[];
                precipitation_probability?: number[];
                wind_speed_10m?: number[];
              };
            };

            const times = data.hourly?.time ?? [];
            const temps = data.hourly?.temperature_2m ?? [];
            const hums = data.hourly?.relative_humidity_2m ?? [];
            const precs = data.hourly?.precipitation ?? [];
            const probs = data.hourly?.precipitation_probability ?? [];
            const winds = data.hourly?.wind_speed_10m ?? [];
            const modelUpdatedUtc = new Date().toISOString();
            const expiresAtUtc = new Date(Date.now() + 3 * 3600 * 1000).toISOString();

            // Filter hourly series starting from the current UTC hour for next 24h
            const nowHourFloor = Date.now() - 3600 * 1000;
            const upcomingIndices: number[] = [];
            for (let i = 0; i < times.length; i += 1) {
              const tIso = times[i].endsWith("Z") ? times[i] : `${times[i]}:00Z`;
              if (Date.parse(tIso) >= nowHourFloor) {
                upcomingIndices.push(i);
                if (upcomingIndices.length >= 24) break;
              }
            }
            const indices =
              upcomingIndices.length > 0
                ? upcomingIndices
                : times.slice(0, 24).map((_, idx) => idx);

            const points: WeatherForecastPoint[] = indices.map((i) => {
              const rawTime = times[i];
              const utcIso = rawTime.endsWith("Z") ? rawTime : `${rawTime}:00Z`;
              return {
                hourUtc: utcIso,
                hourIst: formatUtcToIstLabel(utcIso),
                precipitationMm: Number(precs[i] ?? 0),
                rainProbabilityPct: Number(probs[i] ?? 0),
                temperatureC:
                  temps[i] !== undefined ? Number(temps[i].toFixed(1)) : null,
                relativeHumidityPct:
                  hums[i] !== undefined ? Math.round(hums[i]) : null,
                windSpeedKmh:
                  winds[i] !== undefined ? Number(winds[i].toFixed(1)) : null,
                modelUpdatedUtc,
                expiresAtUtc
              };
            });

            const currentConditions: WeatherCurrentConditions | null = data.current
              ? {
                  temperatureC: Number((data.current.temperature_2m ?? 0).toFixed(1)),
                  relativeHumidityPct: Math.round(data.current.relative_humidity_2m ?? 0),
                  windSpeedKmh: Number((data.current.wind_speed_10m ?? 0).toFixed(1)),
                  precipitationMm: Number((data.current.precipitation ?? 0).toFixed(2)),
                  observedIst: data.current.time
                    ? formatUtcToIstLabel(
                        data.current.time.endsWith("Z")
                          ? data.current.time
                          : `${data.current.time}:00Z`
                      )
                    : formatUtcToIstLabel(modelUpdatedUtc)
                }
              : null;

            if (points.length > 0) {
              weatherCache.set(locationKey, {
                locationKey,
                locationLabel,
                lat,
                lon,
                fetchedAtMs: Date.now(),
                fetchedAtUtc: modelUpdatedUtc,
                currentConditions,
                points
              });
              return {
                locationLabel,
                lat,
                lon,
                fetchedAtUtc: modelUpdatedUtc,
                currentConditions,
                points
              };
            }
          }
        } catch {
          // bounded retry
        }
      }
      return null;
    })().finally(() => {
      inflightWeatherFetches.delete(locationKey);
    });
    inflightWeatherFetches.set(locationKey, fetchTask);
  }

  const fresh = await fetchTask;
  if (fresh) {
    return {
      ...evaluateWeatherAdvisory(fresh.points, nowIso, yardCoverMinutes),
      locationLabel: fresh.locationLabel,
      coordinates: { lat: fresh.lat, lon: fresh.lon },
      availableLocations: hubs,
      currentConditions: fresh.currentConditions,
      fetchedAtUtc: fresh.fetchedAtUtc
    };
  }

  // Fail safely: return unavailable_missing rather than synthetic weather
  return {
    ...evaluateWeatherAdvisory([], nowIso, yardCoverMinutes, {
      provider: "Open-Meteo",
      attributionRequired:
        "Weather data by Open-Meteo.com (CC BY 4.0; non-commercial hosted tier)",
      isNonCommercialHostedTier: true
    }),
    locationLabel,
    coordinates: { lat, lon },
    availableLocations: hubs,
    currentConditions: null,
    fetchedAtUtc: nowIso
  };
}
