"use client";

import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  DEMO_DRYING_SERIES_FIXTURE,
  DryingReading,
  DryingSeriesInput,
  evaluateDryingSeries,
  LanguageCode,
  WeatherAdvisoryResult
} from "@/domain";

interface KallamGuardPanelProps {
  lang: LanguageCode;
}

export function KallamGuardPanel({ lang }: KallamGuardPanelProps) {
  const [series, setSeries] = useState<DryingSeriesInput>(DEMO_DRYING_SERIES_FIXTURE);
  const [grossInput, setGrossInput] = useState<number>(705);
  const [tareInput, setTareInput] = useState<number>(420);
  const [meterInput, setMeterInput] = useState<string>("12.1");
  const [noteInput, setNoteInput] = useState<string>(
    "Tray A-1 morning check; uniform crimson pods"
  );
  const [sampleSwapped, setSampleSwapped] = useState(false);
  const [rewettingLogged, setRewettingLogged] = useState(false);

  const [weather, setWeather] = useState<WeatherAdvisoryResult | null>(null);
  const [yardCoverMinutes, setYardCoverMinutes] = useState<number>(30);
  const [simulateExpired, setSimulateExpired] = useState<boolean>(false);

  // Buyer QR Passport builder state
  const [lotAlias, setLotAlias] = useState("Guntur Teja Lot #01 (Consented Snapshot)");
  const [includeMeter, setIncludeMeter] = useState(true);
  const [includeMoistureEst, setIncludeMoistureEst] = useState(true);
  const [passportToken, setPassportToken] = useState<string | null>(null);
  const [passportQrDataUrl, setPassportQrDataUrl] = useState<string | null>(null);
  const [passportRevoked, setPassportRevoked] = useState(false);
  const [passportError, setPassportError] = useState<string | null>(null);

  const estimate = useMemo(() => evaluateDryingSeries(series), [series]);

  useEffect(() => {
    let active = true;
    fetch(
      `/api/weather?yardCoverMinutes=${yardCoverMinutes}&simulateExpired=${simulateExpired}`
    )
      .then((r) => r.json())
      .then((data: WeatherAdvisoryResult) => {
        if (active) setWeather(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [yardCoverMinutes, simulateExpired]);

  async function handleAddReading(e: React.FormEvent) {
    e.preventDefault();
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
      observationNote: noteInput,
      sampleSwapped,
      rewettingLogged
    };
    setSeries((prev) => ({
      ...prev,
      readings: [...prev.readings, newReading]
    }));
  }

  async function handleCreatePassport() {
    setPassportError(null);
    setPassportRevoked(false);
    try {
      const res = await fetch("/api/passports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          lotId: "demo-lot-60-teja",
          expiresInHours: 168,
          publicFields: {
            lotAlias,
            variety: "Teja",
            cropYear: 2026,
            cropStatus: "new_crop",
            stalkStatus: "with_stalk",
            bagCount: 60,
            recordedDates: series.readings.map((r) => r.capturedAtUtc.slice(0, 10)),
            dryingMethodSummary:
              "Labelled tray weight tracking (wet-basis software estimate; advisory only)",
            latestMoistureEstimatePct: includeMoistureEst
              ? estimate.estimatedMoisturePct
              : null,
            latestMeterReadingPct: includeMeter
              ? series.readings[series.readings.length - 1]?.meterMoisturePct ?? null
              : null,
            evidenceStatus: estimate.status,
            missingTests: [
              "Laboratory aflatoxin test not recorded (no tray reading or forecast detects aflatoxin)"
            ]
          }
        })
      });
      if (res.status === 401) {
        // Guest preview QR only when unauthenticated; never forge identity headers
        const previewPayload = JSON.stringify({
          previewOnly: true,
          lotAlias,
          variety: "Teja",
          moistureEstPct: includeMoistureEst ? estimate.estimatedMoisturePct : null,
          note: "Sign in to issue a persisted, server-revocable QR passport."
        });
        const qr = await QRCode.toDataURL(previewPayload, { width: 180, margin: 1 });
        setPassportQrDataUrl(qr);
        setPassportToken(null);
        setPassportError(
          "Guest preview QR generated locally. Sign in with a verified session to publish a persisted, revocable buyer link."
        );
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        setPassportError(json.error ?? "Could not create passport");
        return;
      }
      setPassportToken(json.token);
      const shareUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/p/${json.token}`
          : `/p/${json.token}`;
      const qr = await QRCode.toDataURL(shareUrl, { width: 180, margin: 1 });
      setPassportQrDataUrl(qr);
    } catch {
      setPassportError("Network error while creating passport");
    }
  }

  async function handleRevokePassport() {
    if (!passportToken) return;
    const res = await fetch(`/api/passports/${passportToken}/revoke`, {
      method: "POST"
    });
    if (res.ok) {
      setPassportRevoked(true);
    }
  }

  return (
    <div className="space-y-6">
      {/* Section A: KallamGuard Tray Log */}
      <section className="rounded-xl border border-[#DCD7CC] bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#113127]">
              {lang === "te"
                ? "కళ్ళం గార్డ్: ట్రే తూకం & తేమ రికార్డు"
                : "KallamGuard: Labelled Tray Weight & Drying Evidence"}
            </h2>
            <p className="text-xs text-[#55615C]">
              Separates grower observation, meter reading, and wet-basis software estimate.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSeries(DEMO_DRYING_SERIES_FIXTURE)}
            className="focus-ring rounded border border-[#C6C0B4] px-2.5 py-1 text-xs font-semibold"
          >
            Reset Demo Tray
          </button>
        </div>

        {/* Status Banner */}
        <div
          className={`mt-4 rounded-lg border p-4 ${
            estimate.status === "valid_estimate"
              ? "border-[#D4E2DC] bg-[#F1F6F3]"
              : "border-[#B8332A] bg-[#FCECEB]"
          }`}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-[#55615C]">
                Status: {estimate.status}
              </div>
              <div className="mt-1 text-2xl font-extrabold text-[#113127]">
                {estimate.estimatedMoisturePct !== null
                  ? `${estimate.estimatedMoisturePct}% estimated moisture`
                  : "Moisture estimate suspended / weight change only"}
              </div>
            </div>
            <div className="text-right text-xs text-[#1A1F1C]">
              <div>
                Net weight: {estimate.initialNetGrams ?? "—"} g →{" "}
                <strong>{estimate.latestNetGrams ?? "—"} g</strong>
              </div>
              <div>
                Dry solids:{" "}
                {estimate.drySolidsGrams !== null ? `${estimate.drySolidsGrams} g` : "—"}
              </div>
              <div>e-NAM reference band: {estimate.enamReferenceBand}</div>
            </div>
          </div>

          <ul className="mt-2 space-y-1 text-xs text-[#3F4A45]">
            {estimate.reasons.map((r, i) => (
              <li key={i}>• {r}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs font-semibold text-[#B8332A]">
            Missing test: No tray reading or forecast detects aflatoxin. Never treat an e-NAM band as food-safety or export proof.
          </p>
        </div>

        {/* Append Tray Reading Form */}
        <form
          onSubmit={handleAddReading}
          className="mt-4 grid grid-cols-1 gap-3 border-t border-[#E7E2D8] pt-4 sm:grid-cols-4"
        >
          <label className="block text-xs font-medium">
            <span>Tray Tare (g)</span>
            <input
              type="number"
              value={tareInput}
              onChange={(e) => setTareInput(Number(e.target.value))}
              className="mt-1 w-full rounded border border-[#C6C0B4] px-2.5 py-1.5 text-sm"
            />
          </label>
          <label className="block text-xs font-medium">
            <span>Gross Weight (g)</span>
            <input
              type="number"
              value={grossInput}
              onChange={(e) => setGrossInput(Number(e.target.value))}
              className="mt-1 w-full rounded border border-[#C6C0B4] px-2.5 py-1.5 text-sm"
            />
          </label>
          <label className="block text-xs font-medium">
            <span>Meter Reading (%)</span>
            <input
              type="number"
              step="0.1"
              value={meterInput}
              onChange={(e) => setMeterInput(e.target.value)}
              className="mt-1 w-full rounded border border-[#C6C0B4] px-2.5 py-1.5 text-sm"
            />
          </label>
          <label className="block text-xs font-medium">
            <span>Grower Observation</span>
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              className="mt-1 w-full rounded border border-[#C6C0B4] px-2.5 py-1.5 text-sm"
            />
          </label>

          <div className="flex flex-wrap items-center gap-4 sm:col-span-3">
            <label className="inline-flex items-center gap-1.5 text-xs">
              <input
                type="checkbox"
                checked={sampleSwapped}
                onChange={(e) => setSampleSwapped(e.target.checked)}
              />
              Sample swapped / material removed (suspends estimate)
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs">
              <input
                type="checkbox"
                checked={rewettingLogged}
                onChange={(e) => setRewettingLogged(e.target.checked)}
              />
              Rewetting event
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="focus-ring rounded-md bg-[#113127] px-4 py-1.5 text-xs font-semibold text-white"
            >
              Add Tray Reading
            </button>
          </div>
        </form>
      </section>

      {/* Section B: Weather Advisory in IST */}
      <section className="rounded-xl border border-[#DCD7CC] bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#113127]">
            {lang === "te"
              ? "వర్షపు హెచ్చరిక (IST సమయం)"
              : "Yard Cover Weather Advisory (IST)"}
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5">
              <span>Cover time (min):</span>
              <input
                type="number"
                min={5}
                max={240}
                value={yardCoverMinutes}
                onChange={(e) => setYardCoverMinutes(Number(e.target.value))}
                className="w-16 rounded border border-[#C6C0B4] px-2 py-1"
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={simulateExpired}
                onChange={(e) => setSimulateExpired(e.target.checked)}
              />
              Test expired forecast
            </label>
          </div>
        </div>

        {weather && (
          <div className="mt-3 space-y-2 text-sm">
            <div
              className={`rounded-lg border p-3 ${
                weather.status === "available"
                  ? weather.alertRecommended
                    ? "border-[#D9822B] bg-[#FFF8EC] text-[#7A4408]"
                    : "border-[#D4E2DC] bg-[#F1F6F3] text-[#113127]"
                  : "border-[#B8332A] bg-[#FCECEB] text-[#5F1813]"
              }`}
            >
              <div className="font-bold">
                {weather.status === "available"
                  ? weather.advisoryNote
                  : `Unavailable (${weather.status}): ${weather.advisoryNote}`}
              </div>
              <div className="mt-1 text-xs">
                Provider: {weather.provider} • Updated (IST):{" "}
                {weather.modelUpdatedIst ?? "Unavailable"} • {weather.attributionRequired}
              </div>
            </div>

            {weather.points.length > 0 && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {weather.points.slice(0, 4).map((p) => (
                  <div
                    key={p.hourUtc}
                    className="rounded border border-[#E7E2D8] bg-[#FAF8F4] p-2 text-xs"
                  >
                    <div className="font-semibold text-[#113127]">{p.hourIst}</div>
                    <div>Rain prob: {p.rainProbabilityPct}%</div>
                    <div>Precip: {p.precipitationMm} mm</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Section C: Buyer-Facing QR Passport Builder */}
      <section className="rounded-xl border border-[#DCD7CC] bg-white p-4 shadow-sm sm:p-6">
        <h2 className="text-lg font-bold text-[#113127]">
          {lang === "te"
            ? "కొనుగోలుదారు QR పాస్‌పోర్ట్ (అప్పులు/డబ్బు వివరాలు లేకుండా)"
            : "Buyer-Facing QR Passport (Consented Fields Only)"}
        </h2>
        <p className="mt-1 text-xs text-[#55615C]">
          Cash due, obligations, and loans are strictly excluded. Owner can revoke anytime.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-3">
            <label className="block text-xs font-medium">
              <span>Public Lot Alias</span>
              <input
                type="text"
                value={lotAlias}
                onChange={(e) => setLotAlias(e.target.value)}
                className="mt-1 w-full rounded border border-[#C6C0B4] px-2.5 py-1.5 text-sm"
              />
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={includeMeter}
                onChange={(e) => setIncludeMeter(e.target.checked)}
              />
              Share latest meter reading
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={includeMoistureEst}
                onChange={(e) => setIncludeMoistureEst(e.target.checked)}
              />
              Share wet-basis software moisture estimate
            </label>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={handleCreatePassport}
                className="focus-ring rounded-lg bg-[#113127] px-4 py-2 text-xs font-semibold text-white"
              >
                Generate Consented QR Passport
              </button>
              {passportToken && !passportRevoked && (
                <button
                  type="button"
                  onClick={handleRevokePassport}
                  className="focus-ring rounded-lg border border-[#B8332A] bg-white px-4 py-2 text-xs font-semibold text-[#B8332A]"
                >
                  Revoke Passport
                </button>
              )}
            </div>
            {passportError && (
              <p className="text-xs font-semibold text-[#B8332A]">{passportError}</p>
            )}
          </div>

          {passportToken && (
            <div className="flex flex-col items-center justify-center rounded-lg border border-[#DCD7CC] bg-[#FAF8F4] p-4 text-center">
              {passportRevoked ? (
                <div className="text-sm font-bold text-[#B8332A]">
                  Passport Revoked — Buyer link now reveals zero lot details.
                </div>
              ) : (
                passportQrDataUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={passportQrDataUrl}
                    alt="Buyer Lot QR Passport"
                    className="h-40 w-40 rounded border border-[#DCD7CC] bg-white p-1"
                  />
                )
              )}
              <a
                href={`/p/${passportToken}`}
                target="_blank"
                rel="noreferrer"
                className="mt-2 text-xs font-semibold text-[#113127] underline"
              >
                Open Buyer View (/p/{passportToken.slice(0, 8)}…)
              </a>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
