"use client";

import { useEffect, useMemo, useState } from "react";
import { BarChart3, Info } from "lucide-react";
import {
  ANGRAU_2023_2024_SERIES,
  formatINR,
  MarketObservation
} from "@/domain";
import { useApp } from "./AppContext";
import {
  AlertBanner,
  Card,
  FreshnessTag,
  PageHeader,
  SkeletonBlock,
  StatusBadge
} from "./ui";

type RangeOption = "7d" | "30d" | "90d" | "1y" | "all";

interface MarketResponse {
  snapshotVersion: string;
  fetchedAtUtc: string;
  tradingDate: string;
  isFallbackStale: boolean;
  sourceUrl: string;
  licenseNote: string;
  quarantinedCount: number;
  observations: MarketObservation[];
  angrauReferenceSeries: typeof ANGRAU_2023_2024_SERIES;
}

export function MarketEvidencePanel() {
  const { lang } = useApp();
  const [data, setData] = useState<MarketResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [variety, setVariety] = useState<"ALL" | "Teja" | "334">("ALL");
  const [range, setRange] = useState<RangeOption>("1y");
  const [operatorView, setOperatorView] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/market")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch(() => {
        setData(null);
        setLoading(false);
      });
  }, []);

  const filteredObservations = useMemo(() => {
    const obs = data?.observations ?? [];
    if (variety === "ALL") return obs;
    return obs.filter((o) => o.variety.toLowerCase().includes(variety.toLowerCase()));
  }, [data, variety]);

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
      modalRupees: s.specialRsQtl
    }));
  }, [data, range]);

  const latestObs = filteredObservations[0] ?? null;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="MARKET INTELLIGENCE · GUNTUR TERMINAL"
        title={lang === "te" ? "మార్కెట్ ధరలు & ఆధారాలు" : "Market Prices"}
        subtitle={
          lang === "te"
            ? "గుంటూరు యార్డ్ ధృవీకరించిన ధరలు, రకాల వారీగా గరిష్ట మరియు కనిష్ట శ్రేణులు."
            : "Verified Guntur mandi ranges by variety and grade, keeping demonstration references clearly separate from live quotes."
        }
        action={
          <div className="flex items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] p-1">
            <button
              type="button"
              onClick={() => setOperatorView(false)}
              className={`min-h-[34px] rounded-[6px] px-3 text-xs font-medium ${
                !operatorView ? "bg-[var(--forest)] text-[#FAF8F3]" : "text-[var(--muted)]"
              }`}
            >
              Farmer View
            </button>
            <button
              type="button"
              onClick={() => setOperatorView(true)}
              className={`min-h-[34px] rounded-[6px] px-3 text-xs font-medium ${
                operatorView ? "bg-[var(--forest)] text-[#FAF8F3]" : "text-[var(--muted)]"
              }`}
            >
              Operator Ledger
            </button>
          </div>
        }
      />

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(["ALL", "Teja", "334"] as const).map((v) => (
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
              {v === "ALL" ? "All Varieties" : `Variety: ${v}`}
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
          {data?.isFallbackStale && (
            <AlertBanner tone="warning" title="Fallback / Stale Reference Active">
              Live data.gov.in AGMARKNET query is unavailable or unkeyed. Displaying explicitly labelled historical benchmark records — never live buyer offers.
            </AlertBanner>
          )}

          {/* Top Modal Price Strip */}
          {latestObs ? (
            <div className="grid grid-cols-1 gap-6 border-y border-[var(--border)] py-5 sm:grid-cols-4">
              <div>
                <p className="text-xs text-[var(--muted)]">Selected Market & Variety</p>
                <p className="mt-1 text-base font-semibold text-[var(--ink)]">
                  {latestObs.market} · {latestObs.variety}
                </p>
                <p className="text-xs text-[var(--muted)]">Grade: {latestObs.grade}</p>
              </div>
              <div className="sm:border-l sm:border-[var(--border)] sm:pl-4">
                <p className="text-xs text-[var(--muted)]">Modal Price</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-[var(--ink)]">
                  {formatINR(latestObs.modalPricePaise)}
                </p>
                <p className="text-xs text-[var(--muted)]">per {latestObs.unit}</p>
              </div>
              <div className="sm:border-l sm:border-[var(--border)] sm:pl-4">
                <p className="text-xs text-[var(--muted)]">Daily Spread (Min – Max)</p>
                <p className="mt-1 text-base font-semibold tabular-nums text-[var(--ink)]">
                  {formatINR(latestObs.minPricePaise)} – {formatINR(latestObs.maxPricePaise)}
                </p>
              </div>
              <div className="sm:border-l sm:border-[var(--border)] sm:pl-4">
                <p className="text-xs text-[var(--muted)]">Source Freshness</p>
                <div className="mt-1">
                  <FreshnessTag
                    source={latestObs.source}
                    timestampLabel={latestObs.date}
                    stale={Boolean(data?.isFallbackStale)}
                  />
                </div>
              </div>
            </div>
          ) : (
            <AlertBanner tone="info">
              No records matched this variety filter in the active snapshot.
            </AlertBanner>
          )}

          {/* Clean Financial Terminal Chart */}
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                  <BarChart3 className="h-4 w-4 text-[var(--forest)]" />
                  <span>Guntur Modal Benchmark Series (ANGRAU Reference)</span>
                </h2>
                <p className="text-xs text-[var(--muted)]">
                  Click or hover points for exact monthly modal quote
                </p>
              </div>
              {hoveredIdx !== null && seriesPoints[hoveredIdx] && (
                <StatusBadge
                  tone="info"
                  label={`${seriesPoints[hoveredIdx].label}: ₹${seriesPoints[hoveredIdx].modalRupees.toLocaleString("en-IN")}/qtl`}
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
                  <polyline
                    fill="none"
                    stroke="var(--forest)"
                    strokeWidth="2.2"
                    points={seriesPoints
                      .map((p, i) => {
                        const x =
                          56 +
                          (i / Math.max(1, seriesPoints.length - 1)) * (608 - 56);
                        const minR = Math.min(...seriesPoints.map((d) => d.modalRupees)) - 500;
                        const maxR = Math.max(...seriesPoints.map((d) => d.modalRupees)) + 500;
                        const y =
                          175 - ((p.modalRupees - minR) / Math.max(1, maxR - minR)) * 135;
                        return `${x.toFixed(1)},${y.toFixed(1)}`;
                      })
                      .join(" ")}
                  />
                )}

                {seriesPoints.map((p, i) => {
                  const x =
                    seriesPoints.length === 1
                      ? 320
                      : 56 + (i / (seriesPoints.length - 1)) * (608 - 56);
                  const minR = Math.min(...seriesPoints.map((d) => d.modalRupees)) - 500;
                  const maxR = Math.max(...seriesPoints.map((d) => d.modalRupees)) + 500;
                  const y =
                    175 - ((p.modalRupees - minR) / Math.max(1, maxR - minR)) * 135;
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
                        fill={active ? "var(--mirchi)" : "var(--forest)"}
                      />
                      <text
                        x={x}
                        y={196}
                        textAnchor="middle"
                        fontSize="10"
                        fill="var(--muted)"
                      >
                        {p.label.slice(0, 6)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </Card>

          {/* Operator Analytical Ledger */}
          {operatorView && filteredObservations.length > 0 && (
            <Card className="overflow-x-auto p-5">
              <h3 className="mb-3 text-sm font-semibold text-[var(--ink)]">
                Observation Ledger (Non-blended Grades)
              </h3>
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                    <th className="py-2 pr-3 font-medium">Date</th>
                    <th className="py-2 pr-3 font-medium">Variety</th>
                    <th className="py-2 pr-3 font-medium">Grade</th>
                    <th className="py-2 pr-3 font-medium">Min</th>
                    <th className="py-2 pr-3 font-medium">Modal</th>
                    <th className="py-2 pr-3 font-medium">Max</th>
                    <th className="py-2 font-medium">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] tabular-nums">
                  {filteredObservations.map((row, idx) => (
                    <tr key={`${row.date}-${row.variety}-${idx}`}>
                      <td className="py-2.5 pr-3">{row.date}</td>
                      <td className="py-2.5 pr-3 font-medium">{row.variety}</td>
                      <td className="py-2.5 pr-3">{row.grade}</td>
                      <td className="py-2.5 pr-3">{formatINR(row.minPricePaise)}</td>
                      <td className="py-2.5 pr-3 font-semibold">{formatINR(row.modalPricePaise)}</td>
                      <td className="py-2.5 pr-3">{formatINR(row.maxPricePaise)}</td>
                      <td className="py-2.5 text-[var(--muted)]">{row.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          <p className="flex items-start gap-2 text-xs text-[var(--muted)]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Grades and stem types are displayed separately. Quarantined anomalous rows: {data?.quarantinedCount ?? 0}.
            </span>
          </p>
        </>
      )}
    </div>
  );
}
