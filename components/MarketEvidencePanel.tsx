"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, Globe2, Info, RefreshCw, ShieldCheck, Sprout } from "lucide-react";
import { GUNTUR_MANDI_DEDUCTIONS, GUNTUR_VARIETY_BENCHMARKS } from "@/lib/gunturResearchData";
import {
  ANGRAU_2023_2024_SERIES,
  ChilliVarietySpec,
  formatINR,
  MarketObservation
} from "@/domain";
import { useApp } from "./AppContext";
import {
  AlertBanner,
  Button,
  Card,
  FreshnessTag,
  PageHeader,
  SkeletonBlock,
  StatusBadge
} from "./ui";

type RangeOption = "7d" | "30d" | "90d" | "1y" | "all";

interface MarketResponse {
  status: string;
  snapshotVersion: string;
  fetchedAtUtc: string;
  tradingDate: string;
  isFallbackStale: boolean;
  sourceUrl: string;
  licenseNote: string;
  quarantinedCount: number;
  observations: MarketObservation[];
  officialHistoricalObservations?: MarketObservation[];
  varietiesCatalog?: ChilliVarietySpec[];
  productionStatistics?: Array<{
    cropYear: string;
    state: string;
    areaHectares: number;
    productionTonnes: number;
    estimateType: string;
    source: string;
  }>;
  fxUsdInr?: {
    base: "USD";
    quote: "INR";
    rate: number;
    date: string;
    source: string;
  } | null;
  angrauReferenceSeries: typeof ANGRAU_2023_2024_SERIES;
}

export function MarketEvidencePanel() {
  const { lang } = useApp();
  const [data, setData] = useState<MarketResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoSync, setAutoSync] = useState(true);
  const [variety, setVariety] = useState<string>("ALL");
  const [range, setRange] = useState<RangeOption>("1y");
  const [operatorView, setOperatorView] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const syncMarketNow = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/market?refresh=true", { cache: "no-store" });
      const d = res.ok ? ((await res.json()) as MarketResponse) : null;
      setData(d);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/market", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<MarketResponse>) : null))
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setData(null);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Continuous background refresh every 5 minutes
  useEffect(() => {
    if (!autoSync) return undefined;
    const id = window.setInterval(() => {
      void syncMarketNow();
    }, 300_000);
    return () => window.clearInterval(id);
  }, [autoSync, syncMarketNow]);

  // Separate live daily quotes vs verified official historical records cleanly
  const liveObservations = useMemo(() => data?.observations ?? [], [data]);
  const combinedDisplayObservations = useMemo(() => {
    const sourceList =
      liveObservations.length > 0
        ? liveObservations
        : (data?.officialHistoricalObservations ?? []);
    if (variety === "ALL") return sourceList;
    return sourceList.filter((o) =>
      o.variety.toLowerCase().includes(variety.toLowerCase())
    );
  }, [liveObservations, data, variety]);

  const seriesPoints = useMemo(() => {
    const base = data?.angrauReferenceSeries ?? ANGRAU_2023_2024_SERIES;
    const sliced =
      range === "7d"
        ? base.slice(-2)
        : range === "30d"
          ? base.slice(-3)
          : range === "90d"
            ? base.slice(-6)
            : base;
    return sliced.map((s) => ({
      label: s.month,
      modalRupees: s.specialRsQtl,
      normalRupees: s.normalRsQtl
    }));
  }, [data, range]);

  const latestObs =
    combinedDisplayObservations[combinedDisplayObservations.length - 1] ?? null;

  let syncedIstLabel = "—";
  if (data?.fetchedAtUtc) {
    try {
      syncedIstLabel =
        new Intl.DateTimeFormat("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          minute: "2-digit",
          day: "2-digit",
          month: "short"
        }).format(new Date(data.fetchedAtUtc)) + " IST";
    } catch {
      syncedIstLabel = data.fetchedAtUtc;
    }
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="MARKET INTELLIGENCE · GUNTUR & NATIONAL CHILLI TYPES"
        title={lang === "te" ? "మార్కెట్ ధరలు & మిర్చి రకాలు" : "Market Prices & Varieties"}
        subtitle={
          lang === "te"
            ? "లైవ్ మార్కెట్ ఫీడ్, ప్రపంచ USD/INR మారకం, 9 ప్రధాన మిర్చి రకాలు మరియు అధికారిక ANGRAU/PJTAU ధరల శ్రేణులు."
            : "Verified Guntur mandi benchmarks, live USD/INR export parity, all canonical chilli varieties, and state production statistics."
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
              <span>{autoSync ? "Live Sync: 5m" : "Auto-Sync Off"}</span>
            </button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void syncMarketNow()}
              disabled={refreshing}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span>{refreshing ? "Syncing..." : "Sync Now"}</span>
            </Button>
            <div className="flex items-center gap-1 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] p-1">
              <button
                type="button"
                onClick={() => setOperatorView(false)}
                className={`min-h-[30px] rounded-[6px] px-2.5 text-xs font-medium ${
                  !operatorView ? "bg-[var(--forest)] text-[#FAF8F3]" : "text-[var(--muted)]"
                }`}
              >
                Farmer View
              </button>
              <button
                type="button"
                onClick={() => setOperatorView(true)}
                className={`min-h-[30px] rounded-[6px] px-2.5 text-xs font-medium ${
                  operatorView ? "bg-[var(--forest)] text-[#FAF8F3]" : "text-[var(--muted)]"
                }`}
              >
                Operator Ledger
              </button>
            </div>
          </div>
        }
      />

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {["ALL", "Teja", "Normal", "Special"].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setVariety(v)}
              className={`min-h-[38px] rounded-[8px] border px-3.5 text-xs font-medium transition-colors ${
                variety === v
                  ? "border-[var(--mirchi)] bg-[var(--mirchi-soft)] text-[var(--mirchi)]"
                  : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--muted)] hover:text-[var(--ink)]"
              }`}
            >
              {v === "ALL" ? "All Active Benchmarks" : v}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] p-1">
          {(["7d", "30d", "90d", "1y", "all"] as RangeOption[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`min-h-[32px] rounded-[6px] px-2.5 text-xs font-medium uppercase ${
                range === r
                  ? "bg-[var(--bg-subtle)] text-[var(--ink)]"
                  : "text-[var(--muted)]"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Card className="p-6">
          <SkeletonBlock lines={4} />
        </Card>
      ) : (
        <>
          {liveObservations.length === 0 ? (
            <AlertBanner
              tone="warning"
              title="Live AGMARKNET Key Unconfigured — Showing Verified Official CSV Series"
            >
              {data?.licenseNote ??
                "Configure DATA_GOV_IN_API_KEY on Vercel to stream today's AGMARKNET spot auctions."}
            </AlertBanner>
          ) : (
            <AlertBanner tone="success" title="Live AGMARKNET Stream Connected">
              Streaming verified live daily mandi auction quotes from data.gov.in (synced {syncedIstLabel}).
            </AlertBanner>
          )}

          {/* Top Price & Live Global Export Parity Strip */}
          <div className="grid grid-cols-1 gap-6 border-y border-[var(--border)] py-5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs text-[var(--muted)]">Active Market & Variety</p>
              <p className="mt-1 text-base font-semibold text-[var(--ink)]">
                {latestObs ? `${latestObs.market} · ${latestObs.variety}` : "Guntur AMC"}
              </p>
              <p className="text-xs text-[var(--muted)]">
                {latestObs ? `${latestObs.grade} (${latestObs.date})` : "Select variety"}
              </p>
            </div>

            <div className="lg:border-l lg:border-[var(--border)] lg:pl-4">
              <p className="text-xs text-[var(--muted)]">
                {liveObservations.length > 0 ? "Live Modal Price" : "Latest Official Spot / Ref"}
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-[var(--ink)]">
                {latestObs ? formatINR(latestObs.modalPricePaise) : "—"}
              </p>
              <p className="text-xs text-[var(--muted)]">
                {latestObs
                  ? `Range ${formatINR(latestObs.minPricePaise)} – ${formatINR(latestObs.maxPricePaise)} / ${latestObs.unit}`
                  : "Enter buyer offer directly"}
              </p>
            </div>

            <div className="lg:border-l lg:border-[var(--border)] lg:pl-4">
              <p className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
                <Globe2 className="h-3.5 w-3.5 text-[var(--forest)]" />
                <span>Live Export Parity (USD/INR)</span>
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-[var(--forest)]">
                {data?.fxUsdInr ? `₹${data.fxUsdInr.rate.toFixed(2)}` : "Unavailable"}
              </p>
              <p className="text-xs text-[var(--muted)]">
                {data?.fxUsdInr
                  ? `${data.fxUsdInr.source} (${data.fxUsdInr.date})`
                  : "Offline FX rate"}
              </p>
            </div>

            <div className="lg:border-l lg:border-[var(--border)] lg:pl-4">
              <p className="text-xs text-[var(--muted)]">Snapshot Freshness</p>
              <div className="mt-1">
                <FreshnessTag
                  source={latestObs?.source ?? "ANGRAU / PJTAU CSV"}
                  timestampLabel={syncedIstLabel}
                  stale={liveObservations.length === 0}
                />
              </div>
            </div>
          </div>

          {/* Interactive ANGRAU Historical Modal Terminal Chart */}
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                  <BarChart3 className="h-4 w-4 text-[var(--forest)]" />
                  <span>Guntur Modal Price Series — Special vs Normal Grade (ANGRAU)</span>
                </h2>
                <p className="text-xs text-[var(--muted)]">
                  Hover or tap data points for grade comparison without silently blending grades
                </p>
              </div>
              {hoveredIdx !== null && seriesPoints[hoveredIdx] && (
                <StatusBadge
                  tone="info"
                  label={`${seriesPoints[hoveredIdx].label}: Special ₹${seriesPoints[hoveredIdx].modalRupees.toLocaleString("en-IN")} · Normal ₹${seriesPoints[hoveredIdx].normalRupees.toLocaleString("en-IN")}`}
                />
              )}
            </div>

            <div className="mt-5">
              <svg viewBox="0 0 640 210" className="h-52 w-full" aria-label="Guntur chilli historical price chart">
                {[40, 85, 130, 175].map((y) => (
                  <line
                    key={y}
                    x1="44"
                    y1={y}
                    x2="620"
                    y2={y}
                    stroke="var(--border)"
                    strokeWidth="1"
                  />
                ))}

                {seriesPoints.length > 1 && (
                  <>
                    {/* Special grade line */}
                    <polyline
                      fill="none"
                      stroke="var(--mirchi)"
                      strokeWidth="2.2"
                      points={seriesPoints
                        .map((p, i) => {
                          const x = 56 + (i / (seriesPoints.length - 1)) * (608 - 56);
                          const allVals = seriesPoints.flatMap((d) => [d.modalRupees, d.normalRupees]);
                          const minR = Math.min(...allVals) - 800;
                          const maxR = Math.max(...allVals) + 800;
                          const y = 175 - ((p.modalRupees - minR) / Math.max(1, maxR - minR)) * 135;
                          return `${x.toFixed(1)},${y.toFixed(1)}`;
                        })
                        .join(" ")}
                    />
                    {/* Normal grade line */}
                    <polyline
                      fill="none"
                      stroke="var(--forest)"
                      strokeWidth="2"
                      strokeDasharray="4 3"
                      points={seriesPoints
                        .map((p, i) => {
                          const x = 56 + (i / (seriesPoints.length - 1)) * (608 - 56);
                          const allVals = seriesPoints.flatMap((d) => [d.modalRupees, d.normalRupees]);
                          const minR = Math.min(...allVals) - 800;
                          const maxR = Math.max(...allVals) + 800;
                          const y = 175 - ((p.normalRupees - minR) / Math.max(1, maxR - minR)) * 135;
                          return `${x.toFixed(1)},${y.toFixed(1)}`;
                        })
                        .join(" ")}
                    />
                  </>
                )}

                {seriesPoints.map((p, i) => {
                  const x =
                    seriesPoints.length === 1
                      ? 320
                      : 56 + (i / (seriesPoints.length - 1)) * (608 - 56);
                  const allVals = seriesPoints.flatMap((d) => [d.modalRupees, d.normalRupees]);
                  const minR = Math.min(...allVals) - 800;
                  const maxR = Math.max(...allVals) + 800;
                  const y = 175 - ((p.modalRupees - minR) / Math.max(1, maxR - minR)) * 135;
                  const active = hoveredIdx === i;
                  return (
                    <g
                      key={p.label}
                      onMouseEnter={() => setHoveredIdx(i)}
                      onFocus={() => setHoveredIdx(i)}
                      className="cursor-pointer"
                    >
                      {active && (
                        <line
                          x1={x}
                          y1="25"
                          x2={x}
                          y2="178"
                          stroke="var(--mirchi)"
                          strokeDasharray="3 3"
                          strokeWidth="1"
                        />
                      )}
                      <circle
                        cx={x}
                        cy={y}
                        r={active ? 5.5 : 3.5}
                        fill="var(--mirchi)"
                      />
                      <text x={x} y={196} textAnchor="middle" fontSize="10" fill="var(--muted)">
                        {p.label.slice(0, 6)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="mt-3 flex flex-wrap gap-4 text-xs text-[var(--muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 bg-[var(--mirchi)]" /> Special Grade
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 border-t-2 border-dashed border-[var(--forest)]" /> Normal Grade
              </span>
            </div>
          </Card>

          {/* Chilli Varieties / Types Master Matrix */}
          {data?.varietiesCatalog && data.varietiesCatalog.length > 0 && (
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                  <Sprout className="h-4 w-4 text-[var(--mirchi)]" />
                  <span>
                    {lang === "te"
                      ? "ప్రధాన మిర్చి రకాలు మరియు ఉపయోగాలు"
                      : "Chilli Varieties & Types Catalog (Guntur & National)"}
                  </span>
                </h2>
                <span className="text-xs text-[var(--muted)]">
                  {data.varietiesCatalog.length} canonical types
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {data.varietiesCatalog.map((item) => {
                  const bench = GUNTUR_VARIETY_BENCHMARKS.find(
                    (b) => b.varietyId === item.varietyId
                  );
                  return (
                    <div
                      key={item.varietyId}
                      className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-canvas)] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--ink)]">
                          {item.canonicalName}{" "}
                          <span className="text-xs font-normal text-[var(--mirchi)]">
                            ({item.marketAlias})
                          </span>
                        </span>
                        <span className="text-xs text-[var(--muted)]">{item.teluguName}</span>
                      </div>
                      {bench && (
                        <div className="mt-2 flex flex-wrap gap-2 text-[11px] tabular-nums">
                          <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--mirchi)]">
                            {bench.shuMin.toLocaleString("en-IN")}–{bench.shuMax.toLocaleString("en-IN")} SHU
                          </span>
                          <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--forest)]">
                            {bench.astaMin}–{bench.astaMax} ASTA
                          </span>
                          <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--muted)]">
                            Max {bench.tradeMoistureMaxPct}% Moist.
                          </span>
                        </div>
                      )}
                      <p className="mt-1.5 text-xs text-[var(--muted)]">{item.typicalUse}</p>
                      <p className="mt-1 text-[10px] text-[var(--muted)]">
                        Source: {item.source}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 border-t border-[var(--border)] pt-4">
                <h3 className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-[var(--muted)]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--forest)]" />
                  <span>Guntur Yard (AMC) Expected Mandi Deductions</span>
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {GUNTUR_MANDI_DEDUCTIONS.map((fee) => (
                    <div
                      key={fee.id}
                      className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--ink)]">
                          {lang === "te" ? fee.feeNameTe : fee.feeNameEn}
                        </span>
                        <span className="font-semibold tabular-nums text-[var(--mirchi)]">
                          {fee.typicalRange}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--muted)]">{fee.notesEn}</p>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          )}

          {/* Observation Ledger & State Production Table */}
          {operatorView && combinedDisplayObservations.length > 0 && (
            <Card className="overflow-x-auto p-5">
              <h3 className="mb-3 text-sm font-semibold text-[var(--ink)]">
                Verified Price Records ({liveObservations.length > 0 ? "Live Daily" : "Official Historical Reference"})
              </h3>
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                    <th className="py-2 pr-3 font-medium">Date</th>
                    <th className="py-2 pr-3 font-medium">Market</th>
                    <th className="py-2 pr-3 font-medium">Variety</th>
                    <th className="py-2 pr-3 font-medium">Grade</th>
                    <th className="py-2 pr-3 font-medium">Modal</th>
                    <th className="py-2 font-medium">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] tabular-nums">
                  {combinedDisplayObservations.map((row, idx) => (
                    <tr key={`${row.date}-${row.variety}-${idx}`}>
                      <td className="py-2.5 pr-3">{row.date}</td>
                      <td className="py-2.5 pr-3">{row.market}</td>
                      <td className="py-2.5 pr-3 font-medium">{row.variety}</td>
                      <td className="py-2.5 pr-3">{row.grade}</td>
                      <td className="py-2.5 pr-3 font-semibold">{formatINR(row.modalPricePaise)}</td>
                      <td className="py-2.5 text-[var(--muted)]">{row.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {data?.productionStatistics && data.productionStatistics.length > 0 && (
            <Card className="overflow-x-auto p-5">
              <h3 className="mb-3 text-sm font-semibold text-[var(--ink)]">
                State-Wise Chilli Production Benchmark (Spices Board India)
              </h3>
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                    <th className="py-2 pr-3 font-medium">Year</th>
                    <th className="py-2 pr-3 font-medium">State</th>
                    <th className="py-2 pr-3 font-medium">Area (ha)</th>
                    <th className="py-2 pr-3 font-medium">Production (tonnes)</th>
                    <th className="py-2 font-medium">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] tabular-nums">
                  {data.productionStatistics
                    .filter((r) => r.cropYear === "2024-25" || r.cropYear === "2025-26")
                    .map((row) => (
                      <tr key={`${row.cropYear}-${row.state}`}>
                        <td className="py-2 pr-3">{row.cropYear}</td>
                        <td className="py-2 pr-3 font-medium">{row.state}</td>
                        <td className="py-2 pr-3">{row.areaHectares.toLocaleString("en-IN")}</td>
                        <td className="py-2 pr-3 font-semibold">
                          {row.productionTonnes.toLocaleString("en-IN")} t
                        </td>
                        <td className="py-2 capitalize text-[var(--muted)]">
                          {row.estimateType.replace(/_/g, " ")}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </Card>
          )}

          <p className="flex items-start gap-2 text-xs text-[var(--muted)]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Grades and varieties remain strictly unblended. Quarantined outlier records: {data?.quarantinedCount ?? 0}.
            </span>
          </p>
        </>
      )}
    </div>
  );
}
