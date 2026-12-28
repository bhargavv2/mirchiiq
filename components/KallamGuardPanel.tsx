"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CloudDrizzle,
  CloudRain,
  Droplets,
  Gauge,
  MapPin,
  RefreshCw,
  Scale,
  ShieldAlert,
  Sun,
  Thermometer,
  Umbrella,
  Wind
} from "lucide-react";
import {
  DEMO_DRYING_SERIES_FIXTURE,
  DryingReading,
  evaluateDryingSeries,
  WeatherAdvisoryResult
} from "@/domain";
import { csrfFetch } from "@/lib/csrfFetch";
import { useApp } from "./AppContext";
import {
  BottomSheet,
  Button,
  Card,
  FieldInput,
  FreshnessTag,
  PageHeader,
  SkeletonBlock,
  StatusBadge,
  ToastBanner
} from "./ui";

type SheetActionMode = "weight" | "moisture" | "covered" | "rain" | null;

function WeatherGlyph({
  rainPct,
  unavailable
}: {
  rainPct: number | null;
  unavailable: boolean;
}) {
  if (unavailable) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className="h-11 w-11 shrink-0" aria-hidden="true">
        <circle cx="24" cy="24" r="18" stroke="var(--warning)" strokeWidth="1.5" strokeDasharray="3 3" />
        <path d="M24 16V26" stroke="var(--warning)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="24" cy="31.5" r="1.5" fill="var(--warning)" />
      </svg>
    );
  }
  if ((rainPct ?? 0) >= 40) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className="h-11 w-11 shrink-0" aria-hidden="true">
        <path
          d="M15 28H33C36.3 28 39 25.3 39 22C39 18.9 36.7 16.4 33.7 16C32.4 11.9 28.5 9 24 9C18.5 9 14 13.5 14 19C11.2 19.6 9 22 9 24.8C9 26.7 11.6 28 15 28Z"
          stroke="var(--mirchi)"
          strokeWidth="1.75"
          fill="var(--mirchi-soft)"
        />
        <path d="M18 33L16.5 37.5M24 33L22.5 37.5M30 33L28.5 37.5" stroke="var(--mirchi)" strokeWidth="1.75" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" fill="none" className="h-11 w-11 shrink-0" aria-hidden="true">
      <circle cx="24" cy="24" r="8" stroke="var(--forest)" strokeWidth="1.75" fill="var(--warning-soft)" />
      <path
        d="M24 8V12M24 36V40M8 24H12M36 24H40M12.7 12.7L15.5 15.5M32.5 32.5L35.3 35.3M35.3 12.7L32.5 15.5M15.5 32.5L12.7 35.3"
        stroke="var(--warning)"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function KallamGuardPanel() {
  const { lang, session } = useApp();
  const [weather, setWeather] = useState<WeatherAdvisoryResult | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [locationId, setLocationId] = useState("LOC-GNT-01");
  const [yardCoverMinutes, setYardCoverMinutes] = useState(30);
  const [autoSync, setAutoSync] = useState(true);

  const [readings, setReadings] = useState<DryingReading[]>(
    DEMO_DRYING_SERIES_FIXTURE.readings
  );
  const [coveredActive, setCoveredActive] = useState(false);

  // Bottom sheet state
  const [sheetMode, setSheetMode] = useState<SheetActionMode>(null);
  const [weightInputGrams, setWeightInputGrams] = useState(292);
  const [moistureInputPct, setMoistureInputPct] = useState(11.8);
  const [noteInput, setNoteInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const syncWeatherNow = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch(
        `/api/weather?locationId=${encodeURIComponent(locationId)}&yardCoverMinutes=${yardCoverMinutes}&refresh=true`,
        { cache: "no-store" }
      );
      const data = res.ok ? ((await res.json()) as WeatherAdvisoryResult) : null;
      setWeather(data);
    } catch {
      setWeather(null);
    } finally {
      setWeatherLoading(false);
      setRefreshing(false);
    }
  }, [locationId, yardCoverMinutes]);

  useEffect(() => {
    let cancelled = false;
    fetch(
      `/api/weather?locationId=${encodeURIComponent(locationId)}&yardCoverMinutes=${yardCoverMinutes}`,
      { cache: "no-store" }
    )
      .then((res) => (res.ok ? (res.json() as Promise<WeatherAdvisoryResult>) : null))
      .then((data) => {
        if (cancelled) return;
        setWeather(data);
        setWeatherLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setWeather(null);
        setWeatherLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [locationId, yardCoverMinutes]);

  // Continuous live auto-sync every 60 seconds
  useEffect(() => {
    if (!autoSync) return undefined;
    const id = window.setInterval(() => {
      void syncWeatherNow();
    }, 60_000);
    return () => window.clearInterval(id);
  }, [autoSync, syncWeatherNow]);

  const seriesResult = useMemo(
    () =>
      evaluateDryingSeries({
        ...DEMO_DRYING_SERIES_FIXTURE,
        readings
      }),
    [readings]
  );

  const weatherUnavailable = !weather || weather.status !== "available";
  const highRisk = Boolean(weather?.status === "available" && weather.alertRecommended);

  const lastReading = readings[readings.length - 1];
  const latestMeter =
    [...readings].reverse().find((r) => r.meterMoisturePct != null)?.meterMoisturePct ??
    null;

  async function submitAction(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const nowIso = new Date().toISOString();
    const newReading: DryingReading = {
      readingId: `rd-${Date.now()}`,
      seriesId: DEMO_DRYING_SERIES_FIXTURE.seriesId,
      deviceEventId: `dev-${Date.now()}`,
      capturedAtUtc: nowIso,
      serverReceivedAtUtc: nowIso,
      trayTareGrams: 50,
      grossGrams:
        sheetMode === "weight"
          ? weightInputGrams + 50
          : (lastReading?.grossGrams ?? 345),
      netGrams:
        sheetMode === "weight"
          ? weightInputGrams
          : (lastReading?.netGrams ?? 295),
      meterMoisturePct: sheetMode === "moisture" ? moistureInputPct : null,
      observationNote:
        noteInput ||
        (sheetMode === "covered"
          ? "Chilli yard tarpaulin cover pulled over trays."
          : sheetMode === "rain"
            ? "Unscheduled light drizzle contact recorded."
            : sheetMode === "moisture"
              ? "Digital moisture meter sample check."
              : "Tray weight measurement"),
      rewettingLogged: sheetMode === "rain"
    };

    if (session.authenticated) {
      await csrfFetch("/api/readings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lotId: "demo-lot-60-teja",
          trayTareGrams: newReading.trayTareGrams,
          grossGrams: newReading.grossGrams,
          meterMoisturePct: newReading.meterMoisturePct,
          observationNote: newReading.observationNote,
          rewettingLogged: newReading.rewettingLogged
        })
      }).catch(() => undefined);
    }

    setReadings((prev) => [...prev, newReading]);
    if (sheetMode === "covered") setCoveredActive(true);
    if (sheetMode === "rain") setCoveredActive(false);

    setSaving(false);
    setSheetMode(null);
    setNoteInput("");
    setToast(
      lang === "te"
        ? "కొలత నమోదు చేయబడింది."
        : "Measurement logged to tray series."
    );
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="DRYING MONITOR · LIVE OPEN-METEO SYNC"
        title={lang === "te" ? "ఆరబెట్టుట పర్యవేక్షణ (Drying Monitor)" : "Drying Monitor"}
        subtitle={
          lang === "te"
            ? "మీ మిర్చి యార్డ్ ఉష్ణోగ్రత, తేమ శాతం, గాలి వేగం మరియు 24 గంటల వర్ష సూచనను నిరంతరం ట్రాక్ చేయండి."
            : "Live Open-Meteo telemetry (temperature, humidity, wind, and rain risk) synced continuously across Andhra, Telangana & Karnataka chilli belts."
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoSync((v) => !v)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--ink)]"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  autoSync ? "animate-pulse bg-[var(--leaf)]" : "bg-[var(--muted)]"
                }`}
              />
              <span>{autoSync ? "Live Sync: 60s" : "Auto-Sync Paused"}</span>
            </button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void syncWeatherNow()}
              disabled={refreshing}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span>{refreshing ? "Syncing..." : "Sync Now"}</span>
            </Button>
          </div>
        }
      />

      {/* Location Selector & Yard Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <MapPin className="h-4 w-4 text-[var(--mirchi)]" />
          <label className="text-xs font-medium text-[var(--muted)]" htmlFor="hub-select">
            Chilli Hub:
          </label>
          <select
            id="hub-select"
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            className="min-h-[36px] rounded-[8px] border border-[var(--border)] bg-[var(--bg-canvas)] px-2.5 text-xs font-semibold text-[var(--ink)]"
          >
            {(weather?.availableLocations ?? [
              { locationId: "LOC-GNT-01", mandalOrMarket: "Guntur Mirchi Yard (AMC)", district: "Guntur" }
            ]).map((loc) => (
              <option key={loc.locationId} value={loc.locationId}>
                {loc.mandalOrMarket} ({loc.district})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {coveredActive ? (
            <StatusBadge tone="info" label="Yard Marked Covered" />
          ) : weatherUnavailable ? (
            <StatusBadge tone="warning" label="Forecast Unavailable — Uncertain" />
          ) : highRisk ? (
            <StatusBadge tone="danger" label="Rain Risk — Prepare Cover" />
          ) : (
            <StatusBadge tone="info" label="Active Continuous Watch" />
          )}
        </div>
      </div>

      {/* Main Weather Atmospheric Panel */}
      <Card
        className={`p-5 sm:p-6 ${
          highRisk
            ? "border-[var(--error)]/40 bg-[var(--error-soft)]/50"
            : weatherUnavailable
              ? "border-[var(--warning)]/40 bg-[var(--warning-soft)]/40"
              : "bg-[var(--bg-surface)]"
        }`}
      >
        {weatherLoading ? (
          <SkeletonBlock lines={4} />
        ) : (
          <>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-4">
                <WeatherGlyph
                  rainPct={weather?.maxRainProbabilityPct ?? null}
                  unavailable={weatherUnavailable}
                />
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                    {weather?.locationLabel ?? "Guntur Mirchi Yard (AMC)"}
                  </p>
                  <h2 className="mt-0.5 text-base font-semibold text-[var(--ink)]">
                    {highRisk
                      ? lang === "te"
                        ? "వర్షం రావచ్చు — కప్పడానికి సిద్ధంగా ఉండండి."
                        : "Rain is possible today. Prepare to cover your chillies."
                      : weatherUnavailable
                        ? lang === "te"
                          ? "వాతావరణ సూచన అందుబాటులో లేదు — సురక్షితం అని భావించవద్దు."
                          : "Weather forecast unavailable — never treat as guaranteed safe."
                        : lang === "te"
                          ? "కల్లం వాతావరణం నిఘాలో ఉంది."
                          : "Live drying conditions open; keep tarpaulins nearby."}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {weather?.advisoryNote ??
                      "Live Open-Meteo response unavailable right now."}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-start gap-2 sm:items-end">
                <FreshnessTag
                  source={weather?.provider ?? "Open-Meteo"}
                  timestampLabel={
                    weather?.modelUpdatedIst ?? "Unavailable / Stale"
                  }
                  stale={weatherUnavailable}
                />
                <label className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <span>Lead time to cover (min):</span>
                  <select
                    value={yardCoverMinutes}
                    onChange={(e) => setYardCoverMinutes(Number(e.target.value))}
                    className="rounded border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-1 text-xs font-medium text-[var(--ink)]"
                  >
                    <option value={15}>15m</option>
                    <option value={30}>30m</option>
                    <option value={60}>60m</option>
                  </select>
                </label>
              </div>
            </div>

            {/* Real-time live weather microclimate metrics */}
            {weather?.currentConditions && (
              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-4 sm:grid-cols-4">
                <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-canvas)] p-3">
                  <p className="flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
                    <Thermometer className="h-3.5 w-3.5 text-[var(--mirchi)]" /> Live Temperature
                  </p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--ink)]">
                    {weather.currentConditions.temperatureC}°C
                  </p>
                </div>
                <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-canvas)] p-3">
                  <p className="flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
                    <Droplets className="h-3.5 w-3.5 text-[var(--forest)]" /> Ambient Humidity
                  </p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--ink)]">
                    {weather.currentConditions.relativeHumidityPct}%
                  </p>
                </div>
                <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-canvas)] p-3">
                  <p className="flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
                    <Wind className="h-3.5 w-3.5 text-[var(--forest)]" /> Yard Wind Speed
                  </p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--ink)]">
                    {weather.currentConditions.windSpeedKmh} km/h
                  </p>
                </div>
                <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-canvas)] p-3">
                  <p className="flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
                    <CloudRain className="h-3.5 w-3.5 text-[var(--mirchi)]" /> Peak Rain Chance
                  </p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--ink)]">
                    {weather.maxRainProbabilityPct ?? 0}%
                  </p>
                </div>
              </div>
            )}

            {/* 24-hour horizontal weather timeline */}
            {weather && weather.points.length > 0 && (
              <div className="mt-5 border-t border-[var(--border)] pt-4">
                <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                  Next 24-Hour Yard Outlook (IST · Temp, Humidity & Rain Risk)
                </p>
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {weather.points.slice(0, 16).map((pt) => {
                    const wet = pt.rainProbabilityPct >= 40 || pt.precipitationMm > 0.2;
                    return (
                      <div
                        key={pt.hourUtc}
                        className={`min-w-[88px] shrink-0 rounded-[10px] border px-2.5 py-2.5 text-center ${
                          wet
                            ? "border-[var(--mirchi)]/35 bg-[var(--mirchi-soft)]"
                            : "border-[var(--border)] bg-[var(--bg-surface)]"
                        }`}
                      >
                        <p className="text-[11px] font-medium text-[var(--muted)]">
                          {pt.hourIst.split(",")[1]?.trim() ?? pt.hourIst}
                        </p>
                        <div className="my-1.5 flex justify-center">
                          {wet ? (
                            <CloudDrizzle className="h-4 w-4 text-[var(--mirchi)]" />
                          ) : (
                            <Sun className="h-4 w-4 text-[var(--warning)]" />
                          )}
                        </div>
                        <p className="text-xs font-semibold tabular-nums text-[var(--ink)]">
                          {pt.temperatureC != null ? `${pt.temperatureC}°` : "—"} · {pt.rainProbabilityPct}%
                        </p>
                        <p className="text-[10px] tabular-nums text-[var(--muted)]">
                          RH {pt.relativeHumidityPct ?? "—"}% · {pt.precipitationMm}mm
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Prominent Daily Farmer Actions */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Button
          variant="primary"
          className="justify-start"
          onClick={() => setSheetMode("weight")}
        >
          <Scale className="h-4 w-4 shrink-0" />
          <span>{lang === "te" ? "బరువు నమోదు" : "Record Weight"}</span>
        </Button>
        <Button
          variant="secondary"
          className="justify-start"
          onClick={() => setSheetMode("moisture")}
        >
          <Gauge className="h-4 w-4 shrink-0" />
          <span>{lang === "te" ? "తేమ రీడింగ్" : "Record Moisture"}</span>
        </Button>
        <Button
          variant="secondary"
          className="justify-start"
          onClick={() => setSheetMode("covered")}
        >
          <Umbrella className="h-4 w-4 shrink-0" />
          <span>{lang === "te" ? "కప్పడం జరిగింది" : "Mark as Covered"}</span>
        </Button>
        <Button
          variant="secondary"
          className="justify-start"
          onClick={() => setSheetMode("rain")}
        >
          <CloudRain className="h-4 w-4 shrink-0" />
          <span>{lang === "te" ? "వర్ష ప్రభావం" : "Record Rain"}</span>
        </Button>
      </div>

      {/* Active Batch + Moisture Trajectory Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-5">
          <div className="flex items-start justify-between gap-2 border-b border-[var(--border)] pb-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                ACTIVE DRYING BATCH
              </p>
              <h3 className="mt-1 font-serif-display text-2xl text-[var(--ink)]">
                {DEMO_DRYING_SERIES_FIXTURE.trayLabel}
              </h3>
            </div>
            <StatusBadge
              tone={seriesResult.status === "valid_estimate" ? "info" : "warning"}
              label={seriesResult.status.replace(/_/g, " ")}
            />
          </div>

          <dl className="mt-4 divide-y divide-[var(--border)] text-sm">
            <div className="flex justify-between py-2.5">
              <dt className="text-[var(--muted)]">Latest sample net weight</dt>
              <dd className="font-semibold tabular-nums">
                {lastReading?.netGrams ?? "—"} g
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[var(--muted)]">Software moisture estimate</dt>
              <dd className="font-semibold tabular-nums text-[var(--forest)]">
                {seriesResult.estimatedMoisturePct ?? "—"}% (wet-basis est.)
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[var(--muted)]">Independently measured meter</dt>
              <dd className="font-semibold tabular-nums text-[var(--ink)]">
                {latestMeter !== null ? `${latestMeter}% (verified meter)` : "Not recorded"}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[var(--muted)]">Rain / rewetting incidents</dt>
              <dd className="font-semibold tabular-nums">
                {readings.filter((r) => r.rewettingLogged).length}
              </dd>
            </div>
          </dl>

          <div className="mt-4 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--muted)]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]">
              <ShieldAlert className="h-3.5 w-3.5 text-[var(--mirchi)]" />
              Measurement Boundary
            </span>
            <p className="mt-1">
              Weight-based estimates do NOT replace moisture meters or laboratory aflatoxin testing and never issue food-safety clearance.
            </p>
          </div>
        </Card>

        {/* Moisture & Weight Chart */}
        <Card className="p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--ink)]">
                Sample Net Weight & Moisture Curve
              </h3>
              <p className="text-xs text-[var(--muted)]">
                Solid line = tray net weight (g) · Highlighted dots = verified meter readings
              </p>
            </div>
            <Droplets className="h-4 w-4 text-[var(--forest)]" />
          </div>

          <div className="mt-5">
            <svg viewBox="0 0 560 190" className="h-48 w-full" aria-label="Drying weight progress chart">
              {[40, 80, 120, 160].map((y) => (
                <line
                  key={y}
                  x1="36"
                  y1={y}
                  x2="545"
                  y2={y}
                  stroke="var(--border)"
                  strokeWidth="1"
                />
              ))}
              <polyline
                fill="none"
                stroke="var(--forest)"
                strokeWidth="2.2"
                points={readings
                  .map((r, i) => {
                    const x =
                      42 +
                      (i / Math.max(1, readings.length - 1)) * (540 - 42);
                    const maxG = Math.max(...readings.map((item) => item.netGrams), 1000);
                    const minG = Math.min(...readings.map((item) => item.netGrams), 250);
                    const y =
                      160 -
                      ((r.netGrams - minG) / Math.max(1, maxG - minG)) * 125;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(" ")}
              />
              {readings.map((r, i) => {
                const x =
                  42 + (i / Math.max(1, readings.length - 1)) * (540 - 42);
                const maxG = Math.max(...readings.map((item) => item.netGrams), 1000);
                const minG = Math.min(...readings.map((item) => item.netGrams), 250);
                const y =
                  160 - ((r.netGrams - minG) / Math.max(1, maxG - minG)) * 125;
                const hasMeter = r.meterMoisturePct != null;
                return (
                  <g key={r.readingId}>
                    <circle
                      cx={x}
                      cy={y}
                      r={hasMeter ? 5.5 : 3.5}
                      fill={hasMeter ? "var(--mirchi)" : "var(--forest)"}
                    />
                    <text
                      x={x}
                      y={180}
                      textAnchor="middle"
                      fontSize="10"
                      fill="var(--muted)"
                    >
                      D{i + 1}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mt-3 flex flex-wrap gap-4 text-xs text-[var(--muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--forest)]" /> Tray weight sample
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--mirchi)]" /> Independently measured meter
            </span>
          </div>
        </Card>
      </div>

      {/* Mobile-friendly BottomSheet for Daily Measurement */}
      <BottomSheet
        open={sheetMode !== null}
        title={
          sheetMode === "weight"
            ? "Record Tray Sample Weight"
            : sheetMode === "moisture"
              ? "Record Meter Moisture Reading"
              : sheetMode === "covered"
                ? "Mark Drying Yard Covered"
                : "Record Rain Exposure"
        }
        subtitle="Appends to tamper-evident drying chronology"
        onClose={() => setSheetMode(null)}
      >
        <form onSubmit={submitAction} className="space-y-4">
          {sheetMode === "weight" && (
            <FieldInput
              label="Net Chilli Weight in Sample Tray (grams)"
              type="number"
              min={50}
              max={5000}
              value={weightInputGrams}
              onChange={(e) => setWeightInputGrams(Number(e.target.value) || 0)}
              required
            />
          )}
          {sheetMode === "moisture" && (
            <FieldInput
              label="Digital Meter Moisture (%)"
              type="number"
              step={0.1}
              min={4}
              max={85}
              value={moistureInputPct}
              onChange={(e) => setMoistureInputPct(Number(e.target.value) || 0)}
              required
            />
          )}
          {(sheetMode === "covered" || sheetMode === "rain") && (
            <div className="flex items-start gap-2 rounded-[8px] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--muted)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]" />
              <span>
                {sheetMode === "covered"
                  ? "Timestamps tarpaulin cover event so moisture estimates account for paused airflow."
                  : "Flags direct rain exposure so re-wetting is visible in traceability logs."}
              </span>
            </div>
          )}
          <FieldInput
            label="Optional field note"
            placeholder="e.g., Covered north yard before 4 PM clouds"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setSheetMode(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Log Entry"}
            </Button>
          </div>
        </form>
      </BottomSheet>

      <ToastBanner
        open={Boolean(toast)}
        tone="success"
        message={toast}
        onClose={() => setToast(null)}
      />
    </div>
  );
}
