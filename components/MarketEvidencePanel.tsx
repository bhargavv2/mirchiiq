"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ANGRAU_2023_2024_SERIES,
  formatINR,
  runDecisionScience,
  SIXTY_BAG_TEJA_FIXTURE,
  SYNTHETIC_TEST_SEASONS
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

type RangeOption = "7d" | "30d" | "90d" | "1y" | "all";

export function MarketEvidencePanel() {
  const { lang } = useApp();
  const [snapshot, setSnapshot] = useState<MarketSnapshotRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedMarket, setSelectedMarket] = useState("Guntur AMC");
  const [selectedVariety, setSelectedVariety] = useState("all");
  const [dateRange, setDateRange] = useState<RangeOption>("1y");
  const [useSyntheticSeasons, setUseSyntheticSeasons] = useState(false);

  useEffect(() => {
    fetch("/api/market")
      .then((r) => r.json())
      .then((data: MarketSnapshotRecord) => {
        setSnapshot(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const filteredSeries = useMemo(() => {
    if (dateRange === "7d" || dateRange === "30d") {
      return ANGRAU_2023_2024_SERIES.slice(-2);
    }
    if (dateRange === "90d") {
      return ANGRAU_2023_2024_SERIES.slice(-4);
    }
    return ANGRAU_2023_2024_SERIES;
  }, [dateRange]);

  const decisionResult = useMemo(
    () =>
      runDecisionScience({
        input: SIXTY_BAG_TEJA_FIXTURE,
        seasons: useSyntheticSeasons ? SYNTHETIC_TEST_SEASONS : [],
        marketCriteria: {
          market: "Guntur",
          commodity: "Red Chilli (Dry)",
          variety: "Teja",
          grade: "UNSPECIFIED"
        },
        seed: 20261228
      }),
    [useSyntheticSeasons]
  );

  // SVG chart
  const chartW = 640;
  const chartH = 200;
  const minVal = 12000;
  const maxVal = 23000;
  const toPoint = (idx: number, val: number) => {
    const denom = Math.max(1, filteredSeries.length - 1);
    const x = 40 + (idx / denom) * (chartW - 60);
    const y = chartH - 25 - ((val - minVal) / (maxVal - minVal)) * (chartH - 45);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };
  const normalPoints = filteredSeries
    .map((d, i) => toPoint(i, d.normalRsQtl))
    .join(" ");
  const specialPoints = filteredSeries
    .map((d, i) => toPoint(i, d.specialRsQtl))
    .join(" ");

  const latestAngrau = filteredSeries[filteredSeries.length - 1];

  return (
    <div className="space-y-6">
      <PageHeader
        title={lang === "te" ? "మార్కెట్ ధరలు & ఆధారాలు" : "Market Prices Terminal"}
        subtitle={
          lang === "te"
            ? "ధృవీకరించిన AGMARKNET డేటా & ANGRAU గుంటూరు సూచిక (రకాలు కలపకుండా)"
            : "Variety-separated Guntur market intelligence, freshness indicators, and historical evidence gating."
        }
        action={
          snapshot && (
            <FreshnessTag
              status={snapshot.status === "live_verified" ? "fresh" : "unavailable"}
              label={
                snapshot.status === "live_verified"
                  ? `Live · ${snapshot.tradingDate}`
                  : "Live AGMARKNET Unconfigured"
              }
            />
          )
        }
      />

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block text-xs font-medium text-[var(--muted)]">
            <span>Market Yard</span>
            <select
              value={selectedMarket}
              onChange={(e) => setSelectedMarket(e.target.value)}
              className="focus-ring mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink)]"
            >
              <option value="Guntur AMC">Guntur AMC</option>
              <option value="Tenali">Tenali</option>
              <option value="Piduguralla">Piduguralla</option>
            </select>
          </label>

          <label className="block text-xs font-medium text-[var(--muted)]">
            <span>Variety / Grouping</span>
            <select
              value={selectedVariety}
              onChange={(e) => setSelectedVariety(e.target.value)}
              className="focus-ring mt-1 min-h-[42px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink)]"
            >
              <option value="all">Compare Normal vs Special (ANGRAU)</option>
              <option value="normal">Normal (Grouped)</option>
              <option value="special">Special (Grouped)</option>
            </select>
          </label>

          <div className="text-xs font-medium text-[var(--muted)]">
            <span>Date Range</span>
            <div className="mt-1 grid grid-cols-5 gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
              {(["7d", "30d", "90d", "1y", "all"] as RangeOption[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setDateRange(r)}
                  className={`focus-ring min-h-[34px] rounded text-xs font-semibold uppercase ${
                    dateRange === r
                      ? "bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs"
                      : "text-[var(--muted)]"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* Live Snapshot Status */}
      {loading ? (
        <SkeletonBlock className="h-28 w-full" />
      ) : snapshot && snapshot.observations.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {snapshot.observations.slice(0, 3).map((o, idx) => (
            <MetricCard
              key={idx}
              label={`${o.market} · ${o.variety} (${o.grade})`}
              value={`${formatINR(o.modalPricePaise)}/qtl`}
              sublabel={`Min ${formatINR(o.minPricePaise)} · Max ${formatINR(
                o.maxPricePaise
              )} · ${o.date}`}
            />
          ))}
        </div>
      ) : (
        <AlertBanner
          tone="warning"
          title={
            lang === "te"
              ? "లైవ్ AGMARKNET ఫీడ్ అందుబాటులో లేదు"
              : "Live AGMARKNET feed unavailable"
          }
        >
          {snapshot?.licenseNote ??
            "Configure DATA_GOV_IN_API_KEY on the server to pull verified daily mandi observations. MirchiIQ never shows synthetic quotes as live market prices."}
        </AlertBanner>
      )}

      {/* ANGRAU Historical Series Chart */}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[var(--ink)]">
              {selectedMarket} · ANGRAU 2023–24 Historical Modal Reference
            </h2>
            <p className="text-xs text-[var(--muted)]">
              Source: ANGRAU Chilli Outlook Table 5. &ldquo;Normal&rdquo; and &ldquo;Special&rdquo; are report groupings; neither identifies an individual Teja lot.
            </p>
          </div>
          {latestAngrau && (
            <div className="flex gap-2">
              <StatusBadge
                tone="neutral"
                label={`Special: ₹${latestAngrau.specialRsQtl.toLocaleString("en-IN")}/qtl`}
              />
              <StatusBadge
                tone="neutral"
                label={`Normal: ₹${latestAngrau.normalRsQtl.toLocaleString("en-IN")}/qtl`}
              />
            </div>
          )}
        </div>

        <div className="mt-4 overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="h-52 w-full min-w-[460px]"
            role="img"
            aria-label="ANGRAU Guntur modal price series"
          >
            {[12000, 15000, 18000, 21000].map((v) => {
              const y =
                chartH - 25 - ((v - minVal) / (maxVal - minVal)) * (chartH - 45);
              return (
                <g key={v}>
                  <line
                    x1={40}
                    y1={y}
                    x2={chartW - 20}
                    y2={y}
                    stroke="var(--border)"
                    strokeDasharray="3 3"
                  />
                  <text x={4} y={y + 4} fontSize="10" fill="var(--muted)">
                    ₹{v / 1000}k
                  </text>
                </g>
              );
            })}
            {selectedVariety !== "special" && (
              <polyline
                fill="none"
                stroke="var(--mirchi)"
                strokeWidth="2.5"
                points={normalPoints}
              />
            )}
            {selectedVariety !== "normal" && (
              <polyline
                fill="none"
                stroke="var(--forest)"
                strokeWidth="2.5"
                points={specialPoints}
              />
            )}
            {filteredSeries.map((d, idx) => {
              const denom = Math.max(1, filteredSeries.length - 1);
              const x = 40 + (idx / denom) * (chartW - 60);
              return (
                <text
                  key={d.month}
                  x={x - 10}
                  y={chartH - 5}
                  fontSize="9"
                  fill="var(--muted)"
                >
                  {d.month.slice(0, 3)}
                </text>
              );
            })}
          </svg>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
          <div className="flex gap-4 font-semibold">
            <span className="text-[var(--mirchi)]">● Normal (Grouped)</span>
            <span className="text-[var(--forest)]">● Special (Grouped)</span>
          </div>
          <span>Arrivals peak Feb 2024: 10,88,789 qtl (market activity, not grower count)</span>
        </div>
      </Card>

      {/* Historical Evidence Gating */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--ink)]">
              Decision Science Evidence Gate (Minimum 5 Matched Years)
            </h2>
            <p className="text-xs text-[var(--muted)]">
              Simulations stay locked off until 5+ matched variety-grade seasons are verified.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-medium text-[var(--ink)]">
            <input
              type="checkbox"
              checked={useSyntheticSeasons}
              onChange={(e) => setUseSyntheticSeasons(e.target.checked)}
            />
            <span>Preview 6-season synthetic fixture (1,000 paths)</span>
          </label>
        </div>

        <div className="mt-4">
          <StatusBadge
            tone={decisionResult.publishedOddsAllowed ? "warning" : "neutral"}
            label={
              decisionResult.publishedOddsAllowed
                ? `Synthetic Simulation Preview (${decisionResult.uniqueUnderlyingSeasons} seasons -> ${decisionResult.simulatedPathCount} paths)`
                : "Deterministic Only (< 5 matched real seasons)"
            }
          />
        </div>
      </Card>
    </div>
  );
}
