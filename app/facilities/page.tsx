"use client";

import Link from "next/link";
import { Building2, IndianRupee, Landmark, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppContext";
import {
  AlertBanner,
  Card,
  PageHeader,
  StatusBadge
} from "@/components/ui";
import {
  GUNTUR_COLD_STORAGE_BENCHMARKS,
  GUNTUR_MANDI_DEDUCTIONS,
  SPICES_BOARD_QUALITY_THRESHOLDS,
  WDRA_FINANCING_TERMS
} from "@/lib/gunturResearchData";

function FacilitiesContent() {
  const { lang } = useApp();
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="GUNTUR COLD STORAGE · MANDI FEES · WDRA CREDIT"
        title={
          lang === "te"
            ? "కోల్డ్ స్టోరేజీలు, యార్డు ఖర్చులు & నిల్వ నిబంధనలు"
            : "Storage Facilities & Guntur Yard Cost Benchmarks"
        }
        subtitle={
          lang === "te"
            ? "బస్తా అద్దె, తరుగు శాతాలు, హమాలీ/కమీషన్ ఖర్చులు మరియు WDRA e-NWR రుణ నియమాల పూర్తి వివరాలు"
            : "Researched Guntur cold-storage corridors, expected seasonal shrinkage, mandi fee structure, Spices Board moisture limits, and WDRA e-NWR financing criteria."
        }
        action={
          <Link
            href="/sell-or-store"
            className="inline-flex min-h-[40px] items-center rounded-[8px] bg-[var(--forest)] px-4 text-xs font-semibold text-[#FAF8F3] hover:opacity-90"
          >
            {lang === "te" ? "నిల్వ లాభనష్టాలు లెక్కించండి" : "Run Sell vs Store Calculator"}
          </Link>
        }
      />

      <AlertBanner tone="warning" title="Verification Notice — Confirm Chamber Quotes Physically">
        Seasonal storage tariffs (typically ₹150–₹190+/bag across 40–45 kg gunny sacks in Guntur, vs NCCD FY2025 baseline ₹130/bag) fluctuate with chamber occupancy, diesel/power rates, and loading timing. Always confirm a written chamber receipt and WDRA registration ID before shifting stock.
      </AlertBanner>

      {/* Cold-Storage Corridors */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-[var(--mirchi)]" />
          <h2 className="text-base font-semibold text-[var(--ink)]">
            {lang === "te"
              ? "గుంటూరు & పల్నాడు శీతల గిడ్డంగుల ప్రామాణిక ధరలు"
              : "Guntur & Palnadu Cold-Storage Tariff Corridors"}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {GUNTUR_COLD_STORAGE_BENCHMARKS.map((c) => (
            <Card key={c.corridorId} className="p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[var(--muted)]">
                  {c.corridorId}
                </span>
                <StatusBadge
                  tone={c.verificationTag === "nccd_published_ref" ? "success" : "info"}
                  label={
                    c.verificationTag === "nccd_published_ref"
                      ? "Published NCCD Ref"
                      : "Researched Band"
                  }
                />
              </div>
              <h3 className="mt-2 text-base font-semibold text-[var(--ink)]">
                {lang === "te" ? c.teluguName : c.corridorName}
              </h3>
              <dl className="mt-4 space-y-2 text-xs">
                <div className="flex justify-between gap-2 border-b border-[var(--border)] pb-1.5">
                  <dt className="text-[var(--muted)]">Seasonal Bag Rent</dt>
                  <dd className="font-semibold tabular-nums text-[var(--forest)]">
                    {c.seasonRentPerBagRangeInr}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-[var(--border)] pb-1.5">
                  <dt className="text-[var(--muted)]">Quintal Equivalent</dt>
                  <dd className="font-medium tabular-nums text-[var(--ink)]">
                    {c.monthlyQtlRateRangeInr}
                  </dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-[var(--border)] pb-1.5">
                  <dt className="text-[var(--muted)]">Bag Weight Band</dt>
                  <dd className="font-medium text-[var(--ink)]">{c.typicalBagBandKg}</dd>
                </div>
                <div className="flex justify-between gap-2 border-b border-[var(--border)] pb-1.5">
                  <dt className="text-[var(--muted)]">Typical Weight Shrinkage</dt>
                  <dd className="font-semibold tabular-nums text-[var(--warning)]">
                    {c.expectedShrinkageRangePct}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--muted)]">Arrival Window</dt>
                  <dd className="font-medium text-[var(--ink)]">{c.peakArrivalMonths}</dd>
                </div>
              </dl>
              <p className="mt-3 text-[11px] leading-relaxed text-[var(--muted)]">
                {c.wdraStatusNote}
              </p>
            </Card>
          ))}
        </div>
      </section>

      {/* Guntur Mirchi Yard (AMC) Mandi Deductions */}
      <Card className="overflow-x-auto p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2 border-b border-[var(--border)] pb-3">
          <IndianRupee className="h-4 w-4 text-[var(--mirchi)]" />
          <h2 className="text-base font-semibold text-[var(--ink)]">
            {lang === "te"
              ? "గుంటూరు మిర్చి యార్డు (AMC) అమ్మకం ఖర్చులు & తరుగు"
              : "Guntur Mirchi Yard (AMC) Deductions & Settlement Charges"}
          </h2>
        </div>

        <table className="w-full min-w-[620px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--border)] text-[var(--muted)]">
              <th className="py-2 pr-3 font-medium">Deduction Item</th>
              <th className="py-2 pr-3 font-medium">Typical Yard Band</th>
              <th className="py-2 pr-3 font-medium">Settlement Rule</th>
              <th className="py-2 font-medium">Source / Guidance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {GUNTUR_MANDI_DEDUCTIONS.map((m) => (
              <tr key={m.id}>
                <td className="py-2.5 pr-3 font-semibold text-[var(--ink)]">
                  {lang === "te" ? m.feeNameTe : m.feeNameEn}
                </td>
                <td className="py-2.5 pr-3 font-semibold tabular-nums text-[var(--mirchi)]">
                  {m.typicalRange}
                </td>
                <td className="py-2.5 pr-3 text-[var(--ink)]">{m.notesEn}</td>
                <td className="py-2.5 text-[var(--muted)]">{m.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* Spices Board & WDRA Reference Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <h2 className="flex items-center gap-2 border-b border-[var(--border)] pb-3 text-base font-semibold text-[var(--ink)]">
            <ShieldCheck className="h-4 w-4 text-[var(--leaf)]" />
            <span>Spices Board, e-NAM &amp; FSSAI Entry Limits</span>
          </h2>
          <div className="mt-4 space-y-3 text-xs">
            {SPICES_BOARD_QUALITY_THRESHOLDS.map((std) => (
              <div
                key={std.parameter}
                className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-canvas)] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--ink)]">{std.parameter}</span>
                  <span className="font-mono text-[11px] font-semibold text-[var(--leaf)]">
                    {std.limitText}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--muted)]">
                  {std.authority} ({std.appliesTo}) — {std.disclaimerEn}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="flex items-center gap-2 border-b border-[var(--border)] pb-3 text-base font-semibold text-[var(--ink)]">
            <Landmark className="h-4 w-4 text-[var(--forest)]" />
            <span>WDRA e-NWR Warehouse Pledge Financing Rules</span>
          </h2>
          <div className="mt-4 space-y-3 text-xs">
            {WDRA_FINANCING_TERMS.map((term) => (
              <div
                key={term.institutionOrScheme}
                className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-canvas)] p-3.5"
              >
                <h3 className="font-semibold text-[var(--ink)]">
                  {term.institutionOrScheme}
                </h3>
                <dl className="mt-2 space-y-1">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--muted)]">Loan-to-Value (LTV)</dt>
                    <dd className="font-semibold tabular-nums text-[var(--forest)]">
                      {term.ltvRange}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--muted)]">Interest Band</dt>
                    <dd className="font-semibold tabular-nums text-[var(--ink)]">
                      {term.typicalInterestBand}
                    </dd>
                  </div>
                </dl>
                <p className="mt-2 text-[11px] text-[var(--muted)]">
                  {term.requirement} {term.subventionNote}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function FacilitiesPage() {
  return (
    <AppShell>
      <FacilitiesContent />
    </AppShell>
  );
}
