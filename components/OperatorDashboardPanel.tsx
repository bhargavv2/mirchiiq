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
  const [sortBy, setSortBy] = useState<"lotId" | "bags" | "expiryDate">("lotId");

  const isAuthorized =
    session.authenticated &&
    (session.role === "cold_storage_operator" ||
      session.role === "fpo_admin" ||
      session.role === "platform_admin");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? SAMPLE_AUTHORIZED_LOTS.filter(
          (l) =>
            l.lotId.toLowerCase().includes(q) ||
            l.variety.toLowerCase().includes(q) ||
            l.growerAlias.toLowerCase().includes(q)
        )
      : [...SAMPLE_AUTHORIZED_LOTS];

    list.sort((a, b) => {
      if (sortBy === "bags") return b.bags - a.bags;
      return String(a[sortBy]).localeCompare(String(b[sortBy]));
    });
    return list;
  }, [search, sortBy]);

  if (!isAuthorized) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="RESTRICTED OPERATIONS"
          title="Cold-Storage Operator Console"
          subtitle="Restricted multi-tenant operations workspace"
        />
        <AlertBanner tone="danger" title="Operator Authorization Required">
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
    <div className="space-y-7">
      <PageHeader
        eyebrow="FACILITY OPERATIONS · TENANT ISOLATED"
        title="Cold-Storage Operator Console"
        subtitle="Authorized facility capacity, consented farmer lots, tariffs, and expiry reminders"
        action={<StatusBadge tone="success" label={`Role: ${session.role}`} />}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Occupied Capacity" value="99 / 500" hint="Bags (Demo facility)" />
        <MetricCard label="Authorized Lots" value="2" hint="Explicit farmer consent active" tone="forest" />
        <MetricCard label="Pending Verifications" value="1" hint="Entry weighment check" tone="warning" />
        <MetricCard label="Expiring Tariffs (30d)" value="0" hint="No imminent expirations" />
      </div>

      {/* Capacity bar */}
      <Card className="p-5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[var(--ink)]">Facility Utilization (Chamber A)</span>
          <span className="tabular-nums text-[var(--muted)]">19.8% occupied · 401 bags free</span>
        </div>
        <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
          <div className="h-full bg-[var(--forest)]" style={{ width: "19.8%" }} />
        </div>
      </Card>

      <AlertBanner tone="info" title="DPDP Privacy Boundary Enforced">
        Farmer private cash obligations, debts, and selling floors are excluded from operator views without separate explicit consent.
      </AlertBanner>

      <Card className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1 max-w-sm">
            <FieldInput
              label="Search authorized lots"
              placeholder="Search lot ID, variety, or grower alias..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <label className="block space-y-1.5 text-xs">
            <span className="font-medium text-[var(--muted)]">Sort table by</span>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "lotId" | "bags" | "expiryDate")
              }
              className="min-h-[44px] rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink)]"
            >
              <option value="lotId">Lot Identifier</option>
              <option value="bags">Bag Quantity</option>
              <option value="expiryDate">Storage Expiry</option>
            </select>
          </label>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                <th className="py-2 pr-3 font-medium">Lot ID</th>
                <th className="py-2 pr-3 font-medium">Grower Alias</th>
                <th className="py-2 pr-3 font-medium">Variety</th>
                <th className="py-2 pr-3 font-medium">Bags</th>
                <th className="py-2 pr-3 font-medium">Tariff Status</th>
                <th className="py-2 pr-3 font-medium">Expiry</th>
                <th className="py-2 font-medium">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] tabular-nums">
              {filtered.map((lot) => (
                <tr key={lot.lotId}>
                  <td className="py-3 pr-3 font-semibold text-[var(--ink)]">{lot.lotId}</td>
                  <td className="py-3 pr-3">{lot.growerAlias}</td>
                  <td className="py-3 pr-3">{lot.variety}</td>
                  <td className="py-3 pr-3 font-medium">{lot.bags}</td>
                  <td className="py-3 pr-3">{lot.tariffStatus}</td>
                  <td className="py-3 pr-3">{lot.expiryDate}</td>
                  <td className="py-3">
                    <StatusBadge
                      tone={lot.verification === "Verified" ? "success" : "warning"}
                      label={lot.verification}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-4 flex items-center gap-1.5 text-xs text-[var(--muted)]">
          <ShieldCheck className="h-4 w-4 text-[var(--leaf)]" />
          Tenant-scoped PostgreSQL RLS prevents cross-organization data visibility across cold-storage companies.
        </p>
      </Card>
    </div>
  );
}
