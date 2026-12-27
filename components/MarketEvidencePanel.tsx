"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ANGRAU_2023_2024_SERIES,
  formatINR,
  LanguageCode,
  runDecisionScience,
  runWalkForwardBacktest,
  SIXTY_BAG_TEJA_FIXTURE,
  SYNTHETIC_TEST_SEASONS
} from "@/domain";
import type { MarketSnapshotRecord } from "@/lib/agmarknetAdapter";

interface MarketEvidencePanelProps {
  lang: LanguageCode;
}

export function MarketEvidencePanel({ lang }: MarketEvidencePanelProps) {
  const [snapshot, setSnapshot] = useState<MarketSnapshotRecord | null>(null);
  const [useSyntheticSeasons, setUseSyntheticSeasons] = useState(false);

  useEffect(() => {
    fetch("/api/market")
      .then((r) => r.json())
      .then((data: MarketSnapshotRecord) => setSnapshot(data))
      .catch(() => undefined);
  }, []);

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

  const backtestRows = useMemo(
    () =>
      useSyntheticSeasons
        ? runWalkForwardBacktest({
            input: SIXTY_BAG_TEJA_FIXTURE,
            orderedSeasons: SYNTHETIC_TEST_SEASONS,
            marketCriteria: {
              market: "Guntur",
              commodity: "Red Chilli (Dry)",
              variety: "Teja",
              grade: "UNSPECIFIED"
            },
            seed: 20261228
          })
        : [],
    [useSyntheticSeasons]
  );

  // Build SVG polyline points for Page 3 ANGRAU chart
  const chartWidth = 640;
  const chartHeight = 200;
  const minVal = 12000;
  const maxVal = 23000;
  const toPoint = (idx: number, val: number) => {
    const x = 35 + (idx / (ANGRAU_2023_2024_SERIES.length - 1)) * (chartWidth - 55);
    const y =
      chartHeight -
      25 -
      ((val - minVal) / (maxVal - minVal)) * (chartHeight - 45);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };
  const normalPoints = ANGRAU_2023_2024_SERIES.map((d, i) =>
    toPoint(i, d.normalRsQtl)
  ).join(" ");
  const specialPoints = ANGRAU_2023_2024_SERIES.map((d, i) =>
    toPoint(i, d.specialRsQtl)
  ).join(" ");

  return (
    <div className="space-y-6">
      {/* ANGRAU 2023-24 Reference Chart (Page 3) */}
      <section className="rounded-xl border border-[#DCD7CC] bg-white p-4 shadow-sm sm:p-6">
        <h2 className="text-lg font-bold text-[#113127]">
          {lang === "te"
            ? "గుంటూరు మిర్చి యార్డ్ (ANGRAU 2023–24 సూచిక)"
            : "A Year at Guntur Mirchi Yard (ANGRAU June 2023 – May 2024)"}
        </h2>
        <p className="mt-1 text-xs text-[#55615C]">
          &ldquo;Normal&rdquo; and &ldquo;Special&rdquo; are the report&apos;s groupings (Source [1], Table 5). Neither series identifies a specific farmer&apos;s Teja grade. In Feb–Apr 2024, Normal fell 21.8% while Special fell 1.6% (₹4,867/qtl spread in April).
        </p>

        <div className="mt-4 overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="h-52 w-full min-w-[460px]"
            role="img"
            aria-label="ANGRAU 2023-24 Guntur Normal vs Special monthly modal prices"
          >
            {[12000, 15000, 18000, 21000].map((v) => {
              const y =
                chartHeight -
                25 -
                ((v - minVal) / (maxVal - minVal)) * (chartHeight - 45);
              return (
                <g key={v}>
                  <line
                    x1={35}
                    y1={y}
                    x2={chartWidth - 20}
                    y2={y}
                    stroke="#E7E2D8"
                    strokeDasharray="3 3"
                  />
                  <text x={2} y={y + 4} fontSize="10" fill="#55615C">
                    {v / 1000}k
                  </text>
                </g>
              );
            })}
            <polyline
              fill="none"
              stroke="#B8332A"
              strokeWidth="2.5"
              points={normalPoints}
            />
            <polyline
              fill="none"
              stroke="#113127"
              strokeWidth="2.5"
              points={specialPoints}
            />
            {ANGRAU_2023_2024_SERIES.map((d, idx) => {
              const x =
                35 +
                (idx / (ANGRAU_2023_2024_SERIES.length - 1)) * (chartWidth - 55);
              return (
                <text
                  key={d.month}
                  x={x - 10}
                  y={chartHeight - 5}
                  fontSize="9"
                  fill="#55615C"
                >
                  {d.month.slice(0, 3)}
                </text>
              );
            })}
          </svg>
        </div>

        <div className="mt-2 flex gap-4 text-xs font-semibold">
          <span className="text-[#B8332A]">● Normal (₹/qtl)</span>
          <span className="text-[#113127]">● Special (₹/qtl)</span>
        </div>
      </section>

      {/* Auditable AGMARKNET Snapshot */}
      <section className="rounded-xl border border-[#DCD7CC] bg-white p-4 shadow-sm sm:p-6">
        <h2 className="text-lg font-bold text-[#113127]">
          Auditable Market Snapshot (Data.gov.in / AGMARKNET)
        </h2>
        {snapshot && (
          <div className="mt-3 space-y-3 text-xs sm:text-sm">
            <div className="rounded-lg border border-[#DCD7CC] bg-[#FAF8F4] p-3">
              <div>
                <strong>Status:</strong> {snapshot.status} •{" "}
                <strong>Trading Date:</strong> {snapshot.tradingDate} •{" "}
                <strong>Snapshot:</strong> {snapshot.snapshotVersion}
              </div>
              <div className="mt-1 text-xs text-[#55615C]">
                {snapshot.licenseNote} • Checksum: {snapshot.fileChecksum.slice(0, 16)} • Quarantined rows:{" "}
                {snapshot.quarantinedCount}
              </div>
            </div>

            {snapshot.observations.length === 0 ? (
              <div
                role="alert"
                className="rounded-lg border border-[#D9822B] bg-[#FFF8EC] p-3 text-xs font-medium text-[#7A4408]"
              >
                Live AGMARKNET quotes are currently unavailable (no server API key configured). MirchiIQ refuses to display synthetic prices as live Guntur market quotes.
              </div>
            ) : (
              <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#113127] text-white">
                    <th className="px-3 py-2">Market</th>
                    <th className="px-3 py-2">Variety</th>
                    <th className="px-3 py-2">Grade</th>
                    <th className="px-3 py-2">Min</th>
                    <th className="px-3 py-2">Modal</th>
                    <th className="px-3 py-2">Max</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.observations.map((o, idx) => (
                    <tr key={idx} className="border-b border-[#E7E2D8]">
                      <td className="px-3 py-2">{o.market}</td>
                      <td className="px-3 py-2">{o.variety}</td>
                      <td className="px-3 py-2">{o.grade}</td>
                      <td className="px-3 py-2">{formatINR(o.minPricePaise)}</td>
                      <td className="px-3 py-2 font-bold">
                        {formatINR(o.modalPricePaise)}
                      </td>
                      <td className="px-3 py-2">{formatINR(o.maxPricePaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Decision Science Evidence Gate & Simulation Explorer (Page 10) */}
      <section className="rounded-xl border border-[#DCD7CC] bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#113127]">
              Decision Science: Evidence Gate & Seeded Season Resampling
            </h2>
            <p className="text-xs text-[#55615C]">
              Fewer than 5 matched years blocks published odds and shows deterministic arithmetic only.
            </p>
          </div>

          <label className="inline-flex items-center gap-2 rounded border border-[#C6C0B4] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold">
            <input
              type="checkbox"
              checked={useSyntheticSeasons}
              onChange={(e) => setUseSyntheticSeasons(e.target.checked)}
            />
            Load 6-season synthetic test fixture (1,000 simulated paths)
          </label>
        </div>

        <div className="mt-4 rounded-lg border border-[#D4E2DC] bg-[#F1F6F3] p-4 text-sm">
          <div className="font-bold text-[#113127]">
            Evidence Status: {decisionResult.evidenceStatus} • Published Odds Allowed:{" "}
            {decisionResult.publishedOddsAllowed ? "YES" : "NO (Deterministic Fallback)"}
          </div>
          <div className="mt-1 text-xs text-[#3F4A45]">
            Matched Seasons: {decisionResult.matchedSeasonCount} • Unique Underlying Seasons:{" "}
            {decisionResult.uniqueUnderlyingSeasons} • Simulated Paths:{" "}
            {decisionResult.simulatedPathCount} • Seed: {decisionResult.seed}
          </div>
          <div className="mt-1 text-xs text-[#3F4A45]">
            Ranking Rule: {decisionResult.rankingRuleSummary}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#113127] text-white">
                <th className="px-3 py-2">Rank</th>
                <th className="px-3 py-2">Sold Now / Stored</th>
                <th className="px-3 py-2">Median Proceeds</th>
                <th className="px-3 py-2">Worst Observed</th>
                <th className="px-3 py-2">Transactions</th>
                <th className="px-3 py-2">Feasible</th>
              </tr>
            </thead>
            <tbody>
              {decisionResult.rankedSplits.slice(0, 6).map((row, idx) => (
                <tr key={row.soldNowBags} className="border-b border-[#E7E2D8]">
                  <td className="px-3 py-2 font-semibold">#{idx + 1}</td>
                  <td className="px-3 py-2">
                    {row.soldNowBags} sold / {row.retainedBags} stored
                  </td>
                  <td className="px-3 py-2 font-bold">
                    {formatINR(row.medianTotalProceedsPaise)}
                  </td>
                  <td className="px-3 py-2">{formatINR(row.worstTotalProceedsPaise)}</td>
                  <td className="px-3 py-2">{row.transactionCount}</td>
                  <td className="px-3 py-2">
                    {row.feasibleUnderLimit
                      ? "Yes"
                      : `No (Shortfall ${formatINR(row.maxShortfallPaise)})`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {backtestRows.length > 0 && (
          <div className="mt-4 border-t border-[#E7E2D8] pt-4">
            <h3 className="text-sm font-bold text-[#113127]">
              Walk-Forward Backtest (Synthetic Test Fixture)
            </h3>
            <div className="mt-2 space-y-1 text-xs">
              {backtestRows.map((b) => (
                <div key={b.heldOutSeason}>
                  Held-out {b.heldOutSeason}: chose {b.chosenSoldNowBags} bags →{" "}
                  <strong>{formatINR(b.chosenProceedsPaise)}</strong> vs Sell-All{" "}
                  {formatINR(b.sellAllProceedsPaise)} (
                  {formatINR(b.gainVsSellAllPaise, { showSign: true })})
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
