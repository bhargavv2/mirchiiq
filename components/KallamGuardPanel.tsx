"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CloudRain,
  Droplets,
  Scale,
  ShieldAlert,
  Umbrella
} from "lucide-react";
import {
  calculateMoistureUncertainty,
  DEMO_DRYING_SERIES_FIXTURE,
  DryingReading,
  DryingSeriesInput,
  evaluateDryingSeries,
  WeatherAdvisoryResult
} from "@/domain";
import { useApp } from "./AppContext";
import {
  AlertBanner,
  Button,
  Card,
  FieldInput,
  FreshnessTag,
  MetricCard,
  PageHeader,
  SkeletonBlock,
  StatusBadge
} from "./ui";

export function KallamGuardPanel() {
  const { lang } = useApp();
  const [series, setSeries] = useState<DryingSeriesInput>(DEMO_DRYING_SERIES_FIXTURE);
  const [grossInput, setGrossInput] = useState<number>(705);
  const [tareInput, setTareInput] = useState<number>(420);
  const [meterInput, setMeterInput] = useState<string>("12.1");
  const [noteInput, setNoteInput] = useState<string>(
    "Tray A-1 morning check; uniform crimson pods"
  );
  const [sampleSwapped, setSampleSwapped] = useState(false);
  const [coveredYard, setCoveredYard] = useState(false);
  const [rewettingLogged, setRewettingLogged] = useState(false);

  const [weather, setWeather] = useState<WeatherAdvisoryResult | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [yardCoverMinutes, setYardCoverMinutes] = useState<number>(30);
  const [simulateExpired, setSimulateExpired] = useState<boolean>(false);

  const estimate = useMemo(() => evaluateDryingSeries(series), [series]);
  const latestReading = series.readings[series.readings.length - 1];

  const uncertainty = useMemo(() => {
    if (
      estimate.status !== "valid_estimate" ||
      !estimate.initialNetGrams ||
      !estimate.latestNetGrams ||
      series.initialMoisturePct === null
    ) {
      return null;
    }
    return calculateMoistureUncertainty({
      initialNetGrams: estimate.initialNetGrams,
      currentNetGrams: estimate.latestNetGrams,
      initialMoisturePct: series.initialMoisturePct,
      startErrorPctPoints: 1.0
    });
  }, [estimate, series.initialMoisturePct]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    fetch(
      `/api/weather?yardCoverMinutes=${yardCoverMinutes}&simulateExpired=${simulateExpired}`,
      { signal: controller.signal }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data: WeatherAdvisoryResult | null) => {
        if (active) {
          setWeather(data);
          setWeatherLoading(false);
        }
      })
      .catch(() => {
        if (active) setWeatherLoading(false);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [yardCoverMinutes, simulateExpired]);

  function appendReading(opts?: { rewetting?: boolean; customNote?: string }) {
    const netGrams = Math.max(0, Math.round(grossInput - tareInput));
    const newReading: DryingReading = {
      readingId: `read-${Date.now()}`,
      seriesId: series.seriesId,
      deviceEventId: `dev-${Date.now()}`,
      capturedAtUtc: new Date().toISOString(),
      serverReceivedAtUtc: new Date().toISOString(),
      trayTareGrams: Math.round(tareInput),
      grossGrams: Math.round(grossInput),
      netGrams,
      meterMoisturePct: meterInput ? Number(meterInput) : null,
      observationNote: opts?.customNote ?? noteInput,
      sampleSwapped,
      rewettingLogged: opts?.rewetting ?? rewettingLogged
    };
    setSeries((prev) => ({
      ...prev,
      readings: [...prev.readings, newReading]
    }));
  }

  // Drying weight progress SVG
  const svgW = 520;
  const svgH = 160;
  const weights = series.readings.map((r) => r.netGrams);
  const maxW = Math.max(1000, ...weights);
  const pts = series.readings
    .map((r, i) => {
      const x =
        series.readings.length === 1
          ? svgW / 2
          : 40 + (i / (series.readings.length - 1)) * (svgW - 60);
      const y = svgH - 25 - (r.netGrams / maxW) * (svgH - 45);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="space-y-6">
      <PageHeader
        title={lang === "te" ? "కళ్ళం పర్యవేక్షణ" : "Drying Monitor"}
        subtitle={
          lang === "te"
            ? "ట్రే నమూనా తూకం, మీటర్ తేమ మరియు IST వర్షపు హెచ్చరికలు (KallamGuard)"
            : "Labelled tray weight logs, measured vs. estimated moisture separation, and IST rain advisories."
        }
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSeries(DEMO_DRYING_SERIES_FIXTURE);
              setCoveredYard(false);
            }}
          >
            Reset Demo Batch
          </Button>
        }
      />

      {/* Batch KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard
          label={lang === "te" ? "ప్రస్తుత బ్యాచ్" : "Active Batch"}
          value={series.trayLabel}
          sublabel="Duration: 4 days (Demo)"
        />
        <MetricCard
          label={lang === "te" ? "మీటర్ కొలిచిన తేమ" : "Measured Moisture"}
          value={
            latestReading?.meterMoisturePct != null
              ? `${latestReading.meterMoisturePct}%`
              : "Not recorded"
          }
          sublabel="Instrument meter reading"
          badge={<StatusBadge tone="neutral" label="Measured" />}
        />
        <MetricCard
          label={lang === "te" ? "సాఫ్ట్‌వేర్ అంచనా తేమ" : "Estimated Moisture Range"}
          value={
            uncertainty
              ? `${uncertainty.minPlausiblePct}–${uncertainty.maxPlausiblePct}%`
              : "Suspended"
          }
          sublabel={
            estimate.estimatedMoisturePct !== null
              ? `Point est. ${estimate.estimatedMoisturePct}% (±1pt start)`
              : "Weight change only"
          }
          badge={
            <StatusBadge
              tone={estimate.status === "valid_estimate" ? "warning" : "error"}
              label={estimate.status === "valid_estimate" ? "Estimated" : "Suspended"}
            />
          }
        />
        <MetricCard
          label={lang === "te" ? "చివరి నమూనా బరువు" : "Last Sample Weight"}
          value={
            estimate.latestNetGrams !== null ? `${estimate.latestNetGrams} g` : "—"
          }
          sublabel={`Dry solids: ${
            estimate.drySolidsGrams !== null ? `${estimate.drySolidsGrams} g` : "—"
          }`}
        />
      </div>

      {/* Prominent Daily Field Actions */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            {lang === "te" ? "రోజువారీ కళ్ళం చర్యలు" : "Quick Yard Actions"}
          </h2>
          {coveredYard && (
            <StatusBadge
              tone="success"
              label={lang === "te" ? "కళ్ళం కప్పబడింది" : "Chillies marked covered"}
            />
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Button
            variant="primary"
            onClick={() => appendReading({ customNote: "Sample weight recorded" })}
          >
            <Scale className="h-4 w-4" />
            <span>{lang === "te" ? "తూకం నమోదు" : "Record Sample Weight"}</span>
          </Button>
          <Button
            variant="secondary"
            onClick={() => appendReading({ customNote: "Meter moisture recorded" })}
          >
            <Droplets className="h-4 w-4" />
            <span>{lang === "te" ? "తేమ నమోదు" : "Record Moisture"}</span>
          </Button>
          <Button
            variant="outline"
            onClick={() => setCoveredYard((v) => !v)}
          >
            <Umbrella className="h-4 w-4" />
            <span>{lang === "te" ? "కళ్ళం కప్పబడింది" : "Mark Covered"}</span>
          </Button>
          <Button
            variant="danger"
            onClick={() =>
              appendReading({
                rewetting: true,
                customNote: "Rain exposure logged on yard"
              })
            }
          >
            <CloudRain className="h-4 w-4" />
            <span>{lang === "te" ? "వర్షం తగిలింది" : "Log Rain Exposure"}</span>
          </Button>
        </div>
      </Card>

      {/* Weather Forecast Timeline (IST) */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-[var(--ink)]">
              {lang === "te"
                ? "రాబోయే 24 గంటల వాతావరణం (IST)"
                : "24-Hour Weather Advisory (IST)"}
            </h2>
            {weather && (
              <FreshnessTag
                status={weather.status === "available" ? "fresh" : "unavailable"}
                label={
                  weather.status === "available"
                    ? `Updated ${weather.modelUpdatedIst ?? "IST"}`
                    : weather.status === "unavailable_expired"
                    ? "Expired"
                    : "Unavailable"
                }
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5">
              <span>Cover time (min):</span>
              <input
                type="number"
                min={5}
                max={240}
                value={yardCoverMinutes}
                onChange={(e) => setYardCoverMinutes(Number(e.target.value))}
                className="w-16 rounded border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-1"
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={simulateExpired}
                onChange={(e) => setSimulateExpired(e.target.checked)}
              />
              <span>Test expired state</span>
            </label>
          </div>
        </div>

        <div className="mt-4">
          {weatherLoading ? (
            <SkeletonBlock className="h-24 w-full" />
          ) : weather && weather.status === "available" ? (
            <div className="space-y-3">
              <AlertBanner
                tone={weather.alertRecommended ? "warning" : "info"}
                title={
                  weather.alertRecommended
                    ? lang === "te"
                      ? "ఈ మధ్యాహ్నం వర్షం పడే అవకాశం ఉంది. మిర్చిని కప్పడానికి సిద్ధంగా ఉండండి."
                      : "Rain is possible today. Prepare to cover your chillies."
                    : "Advisory status"
                }
              >
                {weather.advisoryNote} ({weather.attributionRequired})
              </AlertBanner>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {weather.points.slice(0, 4).map((p) => (
                  <div
                    key={p.hourUtc}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-2.5 text-xs"
                  >
                    <div className="font-semibold text-[var(--ink)]">{p.hourIst}</div>
                    <div className="mt-0.5 text-[var(--muted)]">
                      Rain prob: {p.rainProbabilityPct}% · {p.precipitationMm} mm
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <AlertBanner
              tone="warning"
              title="Weather forecast unavailable — never assume zero rain"
            >
              {weather?.advisoryNote ??
                "Open-Meteo forecast could not be reached. Inspect sky conditions directly."}
            </AlertBanner>
          )}
        </div>
      </Card>

      {/* Drying Progress Line Chart & Manual Form */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            {lang === "te" ? "నమూనా బరువు తగ్గుదల గ్రాఫ్" : "Tray Net Weight Progress"}
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            e-NAM band ({estimate.enamReferenceBand}) is an assay reference only — never food-safety or aflatoxin certification.
          </p>

          <div className="mt-4 overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="h-44 w-full min-w-[380px]"
              role="img"
              aria-label="Tray net sample weight over time"
            >
              <polyline
                fill="none"
                stroke="var(--forest)"
                strokeWidth="2.5"
                points={pts}
              />
              {series.readings.map((r, i) => {
                const x =
                  series.readings.length === 1
                    ? svgW / 2
                    : 40 + (i / (series.readings.length - 1)) * (svgW - 60);
                const y = svgH - 25 - (r.netGrams / maxW) * (svgH - 45);
                return (
                  <g key={r.readingId}>
                    <circle cx={x} cy={y} r="4" fill="var(--mirchi)" />
                    <text x={x - 14} y={svgH - 6} fontSize="9" fill="var(--muted)">
                      {r.netGrams}g
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mt-3 flex items-start gap-2 rounded-lg border border-[var(--error)]/30 bg-[var(--error-soft)] p-3 text-xs text-[var(--error)]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              No tray reading or weather forecast detects aflatoxin. Laboratory documentation is required for food safety or export claims.
            </span>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            {lang === "te" ? "కొత్త కొలత నమోదు" : "Log New Measurement"}
          </h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              appendReading();
            }}
            className="mt-4 space-y-3"
          >
            <div className="grid grid-cols-2 gap-3">
              <FieldInput
                label="Tray Tare (g)"
                type="number"
                value={tareInput}
                onChange={(e) => setTareInput(Number(e.target.value))}
              />
              <FieldInput
                label="Gross Weight (g)"
                type="number"
                value={grossInput}
                onChange={(e) => setGrossInput(Number(e.target.value))}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FieldInput
                label="Meter Reading (%)"
                type="number"
                step="0.1"
                value={meterInput}
                onChange={(e) => setMeterInput(e.target.value)}
              />
              <FieldInput
                label="Grower Observation"
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-4 pt-1 text-xs text-[var(--muted)]">
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={sampleSwapped}
                  onChange={(e) => setSampleSwapped(e.target.checked)}
                />
                <span>Sample swapped (suspends estimate)</span>
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={rewettingLogged}
                  onChange={(e) => setRewettingLogged(e.target.checked)}
                />
                <span>Rewetting event</span>
              </label>
            </div>

            <div className="pt-2">
              <Button type="submit" className="w-full sm:w-auto">
                Save Measurement to Batch
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
