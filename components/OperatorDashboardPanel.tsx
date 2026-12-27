"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useApp } from "./AppContext";
import {
  AlertBanner,
  Card,
  FieldInput,
  MetricCard,
  PageHeader,
  StatusBadge
} from "./ui";

const SAMPLE_AUTHORIZED_LOTS = [
  {
    lotId: "DEMO-LOT-001",
    growerAlias: "Grower #A14 (Consented)",
    variety: "Teja",
    bags: 37,
    tariffStatus: "Verified (₹130/bag seasonal)",
    expiryDate: "2027-06-30",
    verification: "Pending entry weighment"
  },
  {
    lotId: "DEMO-LOT-004",
    growerAlias: "Grower #B09 (Consented)",
    variety: "334",
    bags: 62,
    tariffStatus: "Verified (₹150/bag seasonal)",
    expiryDate: "2027-06-15",
    verification: "Verified"
  }
];

export function OperatorDashboardPanel() {
  const { session } = useApp();
  const [search, setSearch] = useState("");

  const isAuthorized =
    session.authenticated &&
    (session.role === "cold_storage_operator" ||
      session.role === "fpo_admin" ||
      session.role === "platform_admin");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SAMPLE_AUTHORIZED_LOTS;
    return SAMPLE_AUTHORIZED_LOTS.filter(
      (l) =>
        l.lotId.toLowerCase().includes(q) ||
        l.variety.toLowerCase().includes(q) ||
        l.growerAlias.toLowerCase().includes(q)
    );
  }, [search]);

  if (!isAuthorized) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Cold-Storage Operator Console"
          subtitle="Restricted multi-tenant operations workspace"
        />
        <AlertBanner tone="error" title="Operator Authorization Required">
          Access to cold-storage lot operations requires an authenticated{" "}
          <code>cold_storage_operator</code>, <code>fpo_admin</code>, or{" "}
          <code>platform_admin</code> session with MFA.{" "}
          <Link href="/login" className="font-semibold underline">
            Sign in here
          </Link>
          .
        </AlertBanner>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cold-Storage Operator Console"
        subtitle="Authorized facility capacity, consented farmer lots, tariffs, and expiry reminders"
        action={<StatusBadge tone="success" label={`Role: ${session.role}`} />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Occupied Capacity" value="99 / 500" sublabel="Bags (Demo facility)" />
        <MetricCard label="Authorized Lots" value="2" sublabel="Explicit farmer consent active" />
        <MetricCard label="Pending Verifications" value="1" sublabel="Entry weighment check" />
        <MetricCard label="Expiring Tariffs (30d)" value="0" sublabel="No imminent expirations" />
      </div>

      <AlertBanner tone="info" title="Privacy Boundary Enforced">
        Farmer private cash obligations, debts, and selling strategies are never visible in operator views without separate explicit consent.
      </AlertBanner>

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            Authorized Consented Lots
          </h2>
          <div className="w-full sm:w-64">
            <FieldInput
              label=""
              aria-label="Search authorized lots"
              placeholder="Search lot ID or variety..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                <th className="py-2 pr-4 font-medium">Lot ID</th>
                <th className="py-2 pr-4 font-medium">Grower Alias</th>
                <th className="py-2 pr-4 font-medium">Variety</th>
                <th className="py-2 pr-4 font-medium">Bags</th>
                <th className="py-2 pr-4 font-medium">Tariff</th>
                <th className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.lotId} className="border-b border-[var(--border)]">
                  <td className="py-3 pr-4 font-semibold text-[var(--ink)]">
                    {row.lotId}
                  </td>
                  <td className="py-3 pr-4 text-[var(--muted)]">{row.growerAlias}</td>
                  <td className="py-3 pr-4">{row.variety}</td>
                  <td className="py-3 pr-4 font-medium">{row.bags}</td>
                  <td className="py-3 pr-4 text-xs">{row.tariffStatus}</td>
                  <td className="py-3">
                    <StatusBadge
                      tone={row.verification === "Verified" ? "success" : "warning"}
                      label={row.verification}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center gap-2 text-xs text-[var(--muted)]">
          <ShieldCheck className="h-4 w-4 text-[var(--leaf)]" />
          <span>Tenant-isolated PostgreSQL RLS policies enforce organization boundaries.</span>
        </div>
      </Card>
    </div>
  );
}
