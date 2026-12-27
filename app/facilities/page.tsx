"use client";

import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppContext";
import { AlertBanner, Card, PageHeader, StatusBadge } from "@/components/ui";

const DEMO_TARIFFS = [
  {
    id: "DEMO-001",
    name: "Synthetic Guntur Cold Store A (Demo)",
    bagWeight: "40 kg",
    fee: "₹130 / bag",
    period: "Season (180d)",
    billing: "Upfront"
  },
  {
    id: "DEMO-002",
    name: "Synthetic Guntur Cold Store B (Demo)",
    bagWeight: "45 kg",
    fee: "₹150 / bag",
    period: "Season (180d)",
    billing: "Upfront"
  },
  {
    id: "DEMO-003",
    name: "Synthetic Guntur Cold Store C (Demo)",
    bagWeight: "50 kg",
    fee: "₹160 / bag",
    period: "Season (180d)",
    billing: "At withdrawal"
  }
];

function FacilitiesContent() {
  const { lang } = useApp();
  return (
    <div className="space-y-6">
      <PageHeader
        title={lang === "te" ? "కోల్డ్ స్టోరేజీలు & అద్దె వివరాలు" : "Storage Facilities"}
        subtitle={
          lang === "te"
            ? "తేదీ, బరువు బ్యాండ్ మరియు అద్దె కట్టే విధానంతో కూడిన పారదర్శక పట్టిక"
            : "Compare cold-storage weight bands, billing periods, and payment timing."
        }
      />

      <AlertBanner tone="warning" title="Demonstration Values Only">
        NCCD observed ₹130 for a 45–50 kg sack in FY2025 including bundled services. Confirm billing period, included services, and eNWR eligibility directly with your local Guntur cold storage.
      </AlertBanner>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {DEMO_TARIFFS.map((t) => (
          <Card key={t.id} className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--muted)]">{t.id}</span>
              <StatusBadge tone="neutral" label="Demo Tariff" />
            </div>
            <h2 className="mt-2 text-base font-semibold text-[var(--ink)]">{t.name}</h2>
            <dl className="mt-4 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-[var(--muted)]">Weight Band</dt>
                <dd className="font-medium text-[var(--ink)]">{t.bagWeight}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--muted)]">Quoted Fee</dt>
                <dd className="font-semibold text-[var(--forest)]">{t.fee}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--muted)]">Period</dt>
                <dd className="font-medium text-[var(--ink)]">{t.period}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--muted)]">Timing</dt>
                <dd className="font-medium text-[var(--ink)]">{t.billing}</dd>
              </div>
            </dl>
          </Card>
        ))}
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
