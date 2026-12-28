"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CloudRain,
  Plus,
  QrCode,
  RefreshCw,
  Scale,
  Warehouse
} from "lucide-react";
import {
  calculateHoldTheHeat,
  DEMO_DRYING_SERIES_FIXTURE,
  evaluateDryingSeries,
  formatINR,
  MarketObservation,
  SIXTY_BAG_TEJA_FIXTURE,
  WeatherAdvisoryResult
} from "@/domain";
import { useApp } from "./AppContext";
import { AlertBanner, Button, Card, FreshnessTag, SkeletonBlock, StatusBadge } from "./ui";

interface MarketApiPayload {
  snapshotVersion?: string;
  tradingDate?: string;
  isFallbackStale?: boolean;
  sourceUrl?: string;
  observations?: MarketObservation[];
  officialHistoricalObservations?: MarketObservation[];
  fxUsdInr?: { rate: number; date: string; source: string } | null;
}

export function DashboardView() {
  const { lang, session } = useApp();
  const [market, setMarket] = useState<MarketApiPayload | null>(null);
  const [weather, setWeather] = useState<WeatherAdvisoryResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const loadFeeds = useCallback(async () => {
    setSyncing(true);
    try {
      const [w, m] = await Promise.all([
        fetch("/api/weather?locationId=LOC-GNT-01&yardCoverMinutes=30&refresh=true", {
          cache: "no-store"
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch("/api/market?refresh=true", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      ]);
      setWeather(w);
      setMarket(m);
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/weather?locationId=LOC-GNT-01&yardCoverMinutes=30", {
        cache: "no-store"
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch("/api/market", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
    ]).then(([w, m]) => {
      if (cancelled) return;
      setWeather(w);
      setMarket(m);
      setLoading(false);
    });

    const interval = window.setInterval(() => {
      void loadFeeds();
    }, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [loadFeeds]);

  const decision = useMemo(() => calculateHoldTheHeat(SIXTY_BAG_TEJA_FIXTURE), []);
  const drying = useMemo(() => evaluateDryingSeries(DEMO_DRYING_SERIES_FIXTURE), []);

  const todayIst = useMemo(
    () =>
      new Intl.DateTimeFormat(lang === "te" ? "te-IN" : "en-IN", {
        weekday: "long",
        day: "numeric",
        month: "short",
        timeZone: "Asia/Kolkata"
      }).format(new Date()),
    [lang]
  );

  const sellNow = decision.smallestFeasibleBags ?? 60;
  const storeCount = 60 - sellNow;
  const livePrimary = market?.observations?.[0] ?? null;
  const officialPrimary =
    market?.officialHistoricalObservations?.[
      (market.officialHistoricalObservations?.length ?? 1) - 1
    ] ?? null;
  const displayObs = livePrimary ?? officialPrimary;

  const weatherUnavailable = !weather || weather.status !== "available";
  const weatherHighRisk = Boolean(weather?.status === "available" && weather.alertRecommended);

  return (
    <div className="space-y-8">
      {/* Personalized editorial greeting header */}
      <div className="flex flex-col gap-4 border-b border-[var(--border)] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--mirchi)]">
            {lang === "te" ? "గుంటూరు మార్కెట్ · పంట అవలోకనం" : "OVERVIEW · GUNTUR LIVE"}
          </p>
          <h1 className="app-h1 mt-1.5 font-normal text-[var(--ink)]">
            {lang === "te"
              ? "శుభోదయం. మీ పంట, మీ నిర్ణయం."
              : "Your harvest, your decisions."}
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
            <time suppressHydrationWarning>{todayIst} IST</time>
            <span aria-hidden="true">·</span>
            <span>
              {session.authenticated
                ? `${lang === "te" ? (session.displayNameTe ?? session.userId) : (session.displayNameEn ?? session.userId)} · ${session.role.replace(/_/g, " ")}`
                : lang === "te"
                  ? "డెమో ప్రదర్శన మోడ్ (Demo Lot #01)"
                  : "Illustrative workspace (Demo Lot #01)"}
            </span>
            {session.defaultPassportToken && (
              <>
                <span aria-hidden="true">·</span>
                <Link
                  href={`/p/${session.defaultPassportToken}`}
                  className="font-semibold text-[var(--forest)] hover:underline"
                >
                  Passport {session.defaultPassportToken} →
                </Link>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadFeeds()}
            disabled={syncing}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
            <span>{syncing ? "Syncing..." : "Sync Live Data"}</span>
          </Button>
          <Link href="/scan">
            <Button variant="secondary" size="sm">
              <QrCode className="h-3.5 w-3.5 text-[var(--mirchi)]" />
              <span>{lang === "te" ? "QR స్కాన్" : "Scan Farmer QR"}</span>
            </Button>
          </Link>
          <Link href="/harvest">
            <Button variant="primary" size="md">
              <Plus className="h-4 w-4" />
              <span>{lang === "te" ? "పంట లాట్ జోడించండి" : "Add Harvest Lot"}</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Open-layout financial overview with subtle vertical separators */}
      <section aria-label="Harvest and financial summary">
        <div className="grid grid-cols-2 gap-y-6 border-b border-[var(--border)] pb-6 lg:grid-cols-4">
          <div className="pr-4">
            <p className="text-xs font-medium text-[var(--muted)]">
              {lang === "te" ? "అందుబాటులో ఉన్న బస్తాలు" : "Available chilli bags"}
            </p>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-[var(--ink)] sm:text-4xl">
              60 <span className="text-base font-normal text-[var(--muted)]">bags</span>
            </p>
            <p className="mt-1 text-xs text-[var(--muted)]">Teja S17 · 40 kg/bag (Demo)</p>
          </div>

          <div className="border-l border-[var(--border)] pl-4 pr-4">
            <p className="text-xs font-medium text-[var(--muted)]">
              {lang === "te" ? "ప్రస్తుత నికర అమ్మకం అంచనా" : "Est. current net value"}
            </p>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-[var(--leaf)] sm:text-4xl">
              {formatINR(decision.sellAllTodayNetPaise)}
            </p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Demo benchmark quote (not realized sale)
            </p>
          </div>

          <div className="pr-4 lg:border-l lg:border-[var(--border)] lg:pl-4">
            <p className="text-xs font-medium text-[var(--muted)]">
              {lang === "te" ? "గుంటూరు లైవ్ వాతావరణం" : "Guntur live yard weather"}
            </p>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-[var(--ink)] sm:text-4xl">
              {weather?.currentConditions
                ? `${weather.currentConditions.temperatureC}°C`
                : "—"}
            </p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {weather?.currentConditions
                ? `RH ${weather.currentConditions.relativeHumidityPct}% · Tray est. ${drying.estimatedMoisturePct ?? "—"}%`
                : `Tray est. ${drying.estimatedMoisturePct ?? "—"}%`}
            </p>
          </div>

          <div className="border-l border-[var(--border)] pl-4">
            <p className="text-xs font-medium text-[var(--muted)]">
              {lang === "te" ? "కోల్డ్ స్టోరేజ్ సిఫార్సు" : "Recommended storage"}
            </p>
            <p className="mt-2 text-3xl font-semibold tabular-nums text-[var(--ink)] sm:text-4xl">
              {storeCount} <span className="text-base font-normal text-[var(--muted)]">bags</span>
            </p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Sell {sellNow} bags to cover urgent dues
            </p>
          </div>
        </div>
      </section>

      {/* Balanced 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Priority Actions */}
        <aside className="space-y-4 lg:order-2 lg:col-span-4">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
            {lang === "te" ? "తక్షణ చర్యలు" : "Priority Actions"}
          </h2>

          {loading ? (
            <Card className="p-4">
              <SkeletonBlock lines={3} />
            </Card>
          ) : (
            <div className="space-y-3">
              <AlertBanner
                tone={
                  weatherHighRisk ? "danger" : weatherUnavailable ? "warning" : "info"
                }
                title={
                  weatherHighRisk
                    ? lang === "te"
                      ? "వర్ష సూచన — కప్పడానికి సిద్ధంగా ఉండండి"
                      : "Rain Risk — Cover Chilli Yard"
                    : weatherUnavailable
                      ? lang === "te"
                        ? "వాతావరణ సమాచారం అందుబాటులో లేదు"
                        : "Weather Forecast Unavailable"
                      : lang === "te"
                        ? "కల్లం వాతావరణ స్థితి (Live Open-Meteo)"
                        : "Kallam Weather Watch (Live)"
                }
              >
                <p className="mt-0.5 text-xs">
                  {weather?.advisoryNote ??
                    "Live Open-Meteo check unavailable; treat yard safety as uncertain until verified."}
                </p>
                <Link
                  href="/drying"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--forest)] hover:underline"
                >
                  <span>
                    {lang === "te" ? "డ్రయింగ్ మానిటర్ చూడండి" : "Open Drying Monitor"}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </AlertBanner>

              <Card className="p-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[var(--ink)]">
                      {lang === "te" ? "వచ్చే వారం చెల్లింపు" : "Upcoming Cash Obligation"}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--muted)]">
                      Input & labour dues:{" "}
                      <strong className="tabular-nums text-[var(--ink)]">₹1,20,000</strong>{" "}
                      due Jan 2
                    </p>
                  </div>
                </div>
              </Card>

              <Card className="p-4">
                <div className="flex items-start gap-3">
                  <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-[var(--forest)]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[var(--ink)]">
                      {lang === "te" ? "కొనుగోలుదారు పాస్‌పోర్ట్" : "Buyer QR Traceability"}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--muted)]">
                      Moisture meter verification advised before cold-storage sealing.
                    </p>
                    <Link
                      href="/passports"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--forest)] hover:underline"
                    >
                      <span>Create Lot Passport</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </Card>
            </div>
          )}
        </aside>

        {/* Main Column */}
        <div className="space-y-8 lg:order-1 lg:col-span-8">
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--mirchi)]">
                  {lang === "te"
                    ? "తాజా అమ్మకం లేదా నిల్వ విశ్లేషణ"
                    : "LATEST SELLING STRATEGY"}
                </p>
                <h2 className="mt-1 font-serif-display text-2xl text-[var(--ink)]">
                  {lang === "te"
                    ? `${sellNow} బస్తాలు ఇప్పుడే అమ్మి, ${storeCount} బస్తాలు నిల్వ చేయండి`
                    : `Sell ${sellNow} bags today. Store ${storeCount} bags.`}
                </h2>
              </div>
              <Link href="/sell-or-store">
                <Button variant="secondary" size="sm">
                  <Scale className="h-3.5 w-3.5" />
                  <span>{lang === "te" ? "మళ్ళీ లెక్కించు" : "Review Decision"}</span>
                </Button>
              </Link>
            </div>

            <div className="mt-5">
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="bg-[var(--mirchi)] transition-all duration-300"
                  style={{ width: `${(sellNow / 60) * 100}%` }}
                />
                <div
                  className="bg-[var(--leaf)] transition-all duration-300"
                  style={{ width: `${(storeCount / 60) * 100}%` }}
                />
              </div>
              <div className="mt-2.5 flex flex-wrap justify-between gap-2 text-xs text-[var(--muted)]">
                <span>
                  <strong className="text-[var(--mirchi)]">Sell {sellNow} bags</strong> · Covers ₹1,20,000 dues & storage rent
                </span>
                <span>
                  <strong className="text-[var(--leaf)]">Store {storeCount} bags</strong> · Break-even:{" "}
                  <strong className="tabular-nums text-[var(--ink)]">
                    {decision.breakEven
                      ? formatINR(decision.breakEven.wholeRupeeBreakEvenPerQtlPaise)
                      : "—"}
                    /qtl
                  </strong>
                </span>
              </div>
            </div>
          </Card>

          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--ink)]">
                {lang === "te" ? "గుంటూరు మార్కెట్ & మారకం" : "Guntur Market & FX Parity"}
              </h2>
              <Link
                href="/market"
                className="text-xs font-medium text-[var(--forest)] hover:underline"
              >
                Open market terminal →
              </Link>
            </div>

            <Card className="mt-3 p-5">
              {loading ? (
                <SkeletonBlock lines={2} />
              ) : displayObs ? (
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--ink)]">
                        {displayObs.market} — {displayObs.variety} ({displayObs.grade})
                      </span>
                      {!livePrimary && (
                        <StatusBadge tone="warning" label="Official CSV Reference" />
                      )}
                      {market?.fxUsdInr && (
                        <StatusBadge
                          tone="info"
                          label={`USD/INR ₹${market.fxUsdInr.rate.toFixed(2)}`}
                        />
                      )}
                    </div>
                    <p className="mt-1 text-2xl font-semibold tabular-nums text-[var(--ink)]">
                      {formatINR(displayObs.modalPricePaise)}{" "}
                      <span className="text-xs font-normal text-[var(--muted)]">
                        / {displayObs.unit} modal
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      Range: {formatINR(displayObs.minPricePaise)} –{" "}
                      {formatINR(displayObs.maxPricePaise)}
                    </p>
                  </div>
                  <FreshnessTag
                    source={displayObs.source}
                    timestampLabel={displayObs.date}
                    stale={!livePrimary}
                  />
                </div>
              ) : (
                <div className="flex items-start gap-3 text-sm text-[var(--muted)]">
                  <Warehouse className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warning)]" />
                  <p>
                    Verified live AGMARKNET feed unavailable right now. Use your direct buyer quote in Sell or Store.
                  </p>
                </div>
              )}
            </Card>
          </div>

          <p className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
            <CloudRain className="h-3.5 w-3.5 shrink-0" />
            <span>
              Continuous 60-second live sync active for Guntur Open-Meteo conditions and market parity.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
