"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  Package,
  Plus,
  ThermometerSun
} from "lucide-react";
import {
  ANGRAU_2023_2024_SERIES,
  calculateHoldTheHeat,
  DEMO_DRYING_SERIES_FIXTURE,
  evaluateDryingSeries,
  formatINR,
  SIXTY_BAG_TEJA_FIXTURE,
  WeatherAdvisoryResult
} from "@/domain";
import type { MarketSnapshotRecord } from "@/lib/agmarknetAdapter";
import { useApp } from "./AppContext";
import {
  AlertBanner,
  Card,
  FreshnessTag,
  MetricCard,
  PageHeader,
  SkeletonBlock,
  StatusBadge
} from "./ui";

export function DashboardView() {
  const { lang, session } = useApp();
  const [weather, setWeather] = useState<WeatherAdvisoryResult | null>(null);
  const [market, setMarket] = useState<MarketSnapshotRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/weather?yardCoverMinutes=30")
        .then((r) => r.json())
        .catch(() => null),
      fetch("/api/market")
        .then((r) => r.json())
        .catch(() => null)
    ]).then(([w, m]) => {
      if (!active) return;
      setWeather(w);
      setMarket(m);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const demoCalc = calculateHoldTheHeat(SIXTY_BAG_TEJA_FIXTURE);
  const dryingEst = evaluateDryingSeries(DEMO_DRYING_SERIES_FIXTURE);
  const todayLabel = new Intl.DateTimeFormat(lang === "te" ? "te-IN" : "en-IN", {
    dateStyle: "medium",
    timeZone: "Asia/Kolkata"
  }).format(new Date());

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          lang === "te"
            ? session.authenticated
              ? "నమస్కారం! మీ పంట సారాంశం"
              : "రైతు సారాంశం (డెమో పరిదృశ్యం)"
            : session.authenticated
            ? "Your harvest, your decisions."
            : "Farmer Overview (Demo Preview)"
        }
        subtitle={`${todayLabel} · Guntur Mirchi Yard`}
        action={
          <Link
            href="/harvest"
            className="focus-ring inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--forest)] px-4 text-sm font-medium text-white hover:bg-[var(--forest-hover)]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            <span>{lang === "te" ? "పంట లాట్ జోడించండి" : "Add Harvest Lot"}</span>
          </Link>
        }
      />

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label={lang === "te" ? "అందుబాటులో ఉన్న బస్తాలు" : "Available Chilli Bags"}
          value="60 bags"
          sublabel="Teja · 24.00 qtl (Demo Fixture)"
        />
        <MetricCard
          label={
            lang === "te"
              ? "అంచనా నికర విలువ (Estimate)"
              : "Estimated Net Sale Value"
          }
          value={formatINR(demoCalc.sellAllTodayNetPaise)}
          sublabel={
            lang === "te"
              ? "₹14,000/qtl ఉదాహరణ ఆఫర్ ఆధారంగా (అంచనా మాత్రమే)"
              : "Estimate from example ₹14,000/qtl offer — not realized cash"
          }
          badge={<StatusBadge tone="neutral" label="Estimate" />}
        />
        <MetricCard
          label={lang === "te" ? "చురుకైన ఎండబెట్టే బ్యాచ్‌లు" : "Active Drying Batches"}
          value="1 batch"
          sublabel={`Est. ${dryingEst.estimatedMoisturePct ?? "—"}% moisture`}
        />
        <MetricCard
          label={lang === "te" ? "స్టోరేజ్‌లో ఉన్న లాట్‌లు" : "Lots in Storage"}
          value="0 stored"
          sublabel="37 bags planned for storage in demo split"
        />
      </div>

      {/* Action Required */}
      <section aria-labelledby="action-required-heading" className="space-y-3">
        <h2
          id="action-required-heading"
          className="text-base font-semibold text-[var(--ink)]"
        >
          {lang === "te" ? "తక్షణ చర్య అవసరం" : "Action Required"}
        </h2>

        {loading ? (
          <SkeletonBlock className="h-20 w-full" />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {weather?.status === "available" ? (
              <AlertBanner
                tone={weather.alertRecommended ? "warning" : "info"}
                title={
                  weather.alertRecommended
                    ? lang === "te"
                      ? "వర్షం సూచన — కళ్ళం కప్పడానికి సిద్ధంగా ఉండండి"
                      : "Rain possible — prepare to cover chillies"
                    : lang === "te"
                    ? "ప్రస్తుత వాతావరణ సలహా (IST)"
                    : "Current Weather Advisory (IST)"
                }
              >
                {weather.advisoryNote}
              </AlertBanner>
            ) : (
              <AlertBanner
                tone="warning"
                title={
                  lang === "te"
                    ? "వాతావరణ సమాచారం అందుబాటులో లేదు"
                    : "Weather forecast unavailable"
                }
              >
                {weather?.advisoryNote ??
                  "Weather provider unreachable; inspect yard directly before leaving chillies uncovered."}
              </AlertBanner>
            )}

            <AlertBanner
              tone="info"
              title={
                lang === "te"
                  ? "రాబోయే గడువు & పరీక్షలు"
                  : "Upcoming Deadline & Missing Tests"
              }
            >
              {lang === "te"
                ? "₹1,20,000 చెల్లింపు గడువు 2027-01-02 · ల్యాబ్ అఫ్లాటాక్సిన్ పరీక్ష నమోదు కాలేదు."
                : "Example obligation ₹1,20,000 due 2027-01-02 · Laboratory aflatoxin test not yet recorded."}
            </AlertBanner>
          </div>
        )}
      </section>

      {/* Main Grid: Harvest + Market + Decision Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--ink)]">
              {lang === "te" ? "గుంటూరు మార్కెట్ అవలోకనం" : "Guntur Market Overview"}
            </h2>
            {market && (
              <FreshnessTag
                status={market.status === "live_verified" ? "fresh" : "unavailable"}
                label={
                  market.status === "live_verified"
                    ? `Live · ${market.tradingDate}`
                    : "Live Feed Unconfigured"
                }
              />
            )}
          </div>

          {market && market.observations.length > 0 ? (
            <div className="mt-4 space-y-2 text-sm">
              {market.observations.slice(0, 3).map((o, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-lg border border-[var(--border)] px-3 py-2"
                >
                  <span className="font-medium">
                    {o.variety} ({o.grade})
                  </span>
                  <span className="font-semibold text-[var(--forest)]">
                    {formatINR(o.modalPricePaise)}/qtl
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-4 text-xs text-[var(--muted)]">
              <div className="flex items-center gap-2 font-semibold text-[var(--ink)]">
                <AlertTriangle className="h-4 w-4 text-[var(--warning)]" />
                <span>
                  {lang === "te"
                    ? "ప్రస్తుత లైవ్ AGMARKNET ధరలు అందుబాటులో లేవు"
                    : "Live AGMARKNET feed not configured"}
                </span>
              </div>
              <p className="mt-1">
                Historical ANGRAU 2023–24 reference: Special Apr 2024 ₹17,967/qtl vs Normal ₹13,100/qtl (groupings only; does not determine today&apos;s Teja offer).
              </p>
              <div className="mt-3 flex flex-wrap gap-3 text-[11px]">
                {ANGRAU_2023_2024_SERIES.slice(-3).map((r) => (
                  <span key={r.month} className="rounded bg-[var(--bg-surface)] px-2 py-1">
                    {r.month}: ₹{r.specialRsQtl.toLocaleString("en-IN")} (Special)
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 flex justify-end">
            <Link
              href="/evidence"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--forest)] hover:underline"
            >
              <span>Open Market Terminal</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-5">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            {lang === "te" ? "అమ్మకం vs నిల్వ సారాంశం" : "Your Selling Strategy"}
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {lang === "te"
              ? "60 బస్తాల ఉదాహరణ విభజన (₹1,20,000 గడువు ఆధారంగా)"
              : "Illustrative cash-constrained allocation (60 bags Teja)"}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-[var(--bg-subtle)] p-3">
              <div className="text-xs text-[var(--muted)]">
                {lang === "te" ? "ఇప్పుడు అమ్మండి" : "Sell now"}
              </div>
              <div className="mt-1 text-xl font-semibold text-[var(--ink)]">
                {demoCalc.smallestFeasibleBags} bags
              </div>
            </div>
            <div className="rounded-lg bg-[var(--bg-subtle)] p-3">
              <div className="text-xs text-[var(--muted)]">
                {lang === "te" ? "నిల్వకు సిద్ధం" : "Available to store"}
              </div>
              <div className="mt-1 text-xl font-semibold text-[var(--forest)]">
                {demoCalc.totalBags - (demoCalc.smallestFeasibleBags ?? 0)} bags
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-lg border border-[var(--border)] p-3 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--muted)]">Break-even price</span>
              <span className="font-semibold text-[var(--mirchi)]">
                {demoCalc.breakEven
                  ? `${formatINR(demoCalc.breakEven.wholeRupeeBreakEvenPerQtlPaise)}/qtl`
                  : "—"}
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/sell-or-store"
              className="focus-ring inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--forest)] px-4 text-sm font-medium text-white hover:bg-[var(--forest-hover)]"
            >
              <Calculator className="h-4 w-4" />
              <span>{lang === "te" ? "మళ్ళీ లెక్కించు" : "Recalculate"}</span>
            </Link>
            <Link
              href="/drying"
              className="focus-ring inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[var(--border)] px-3 text-sm font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
            >
              <ThermometerSun className="h-4 w-4" />
              <span>{lang === "te" ? "కళ్ళం" : "Drying"}</span>
            </Link>
          </div>
        </Card>
      </div>

      {/* Harvest Summary Row */}
      <Card className="p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            {lang === "te" ? "నా పంట లాట్‌లు" : "My Harvest"}
          </h2>
          <Link
            href="/harvest"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--forest)] hover:underline"
          >
            <span>Manage Harvest</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[var(--border)] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--bg-subtle)] text-[var(--forest)]">
              <Package className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div>
              <div className="text-sm font-semibold text-[var(--ink)]">
                DEMO-LOT-001 · Teja (With Stalk)
              </div>
              <div className="text-xs text-[var(--muted)]">
                60 bags · 2,400 kg · Est. moisture {dryingEst.estimatedMoisturePct ?? "—"}%
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge tone="neutral" label="Ready for Sale (Demo)" />
            <Link
              href="/sell-or-store"
              className="focus-ring rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
            >
              Plan Split
            </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
