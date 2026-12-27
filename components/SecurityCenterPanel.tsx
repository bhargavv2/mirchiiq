"use client";

import { useState } from "react";
import { useApp } from "./AppContext";
import { AlertBanner, Button, Card, MetricCard, PageHeader } from "./ui";

interface SecurityOverviewResponse {
  mode: string;
  auditChainIntegrityValid: boolean;
  counts: {
    criticalAlerts: number;
    deniedRequests: number;
    totalRecentEvents: number;
  };
  recentEvents: Array<{
    eventId: string;
    timestamp: string;
    action: string;
    resourceType: string;
    outcome: string;
    reasonCode: string;
    severity: string;
  }>;
}

export function SecurityCenterPanel() {
  const { lang } = useApp();
  const [data, setData] = useState<SecurityOverviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadRestrictedOverview() {
    setError(null);
    const res = await fetch("/api/security/overview");
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(
        json.error ??
          "Restricted: Platform Administrator authentication with MFA is required."
      );
      setData(null);
      return;
    }
    const json = (await res.json()) as SecurityOverviewResponse;
    setData(json);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          lang === "te"
            ? "MirchiIQ సెక్యూరిటీ సెంటర్"
            : "MirchiIQ Security Center"
        }
        subtitle="OWASP ASVS Level 2 application controls & tamper-evident audit ledger"
        action={
          <Button onClick={loadRestrictedOverview}>Check Admin Audit Feed</Button>
        }
      />

      {error && <AlertBanner tone="error">{error}</AlertBanner>}

      {data && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MetricCard
              label="Audit Chain Integrity"
              value={data.auditChainIntegrityValid ? "Verified" : "Broken"}
            />
            <MetricCard
              label="Critical Alerts"
              value={String(data.counts.criticalAlerts)}
            />
            <MetricCard
              label="Denied Requests"
              value={String(data.counts.deniedRequests)}
            />
            <MetricCard
              label="Recent Events"
              value={String(data.counts.totalRecentEvents)}
            />
          </div>

          <Card className="overflow-x-auto p-4">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                  <th className="py-2 pr-4">Time</th>
                  <th className="py-2 pr-4">Action</th>
                  <th className="py-2 pr-4">Outcome</th>
                  <th className="py-2 pr-4">Reason</th>
                  <th className="py-2">Severity</th>
                </tr>
              </thead>
              <tbody>
                {data.recentEvents.map((ev) => (
                  <tr key={ev.eventId} className="border-b border-[var(--border)]">
                    <td className="py-2 pr-4">{ev.timestamp}</td>
                    <td className="py-2 pr-4 font-semibold">{ev.action}</td>
                    <td className="py-2 pr-4">{ev.outcome}</td>
                    <td className="py-2 pr-4">{ev.reasonCode}</td>
                    <td className="py-2">{ev.severity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="p-5 text-xs">
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            Active Application Controls
          </h2>
          <ul className="mt-2 space-y-1.5 text-[var(--muted)]">
            <li>• Phone + OTP &amp; 15+ char password auth, scrypt hashing, HttpOnly cookies</li>
            <li>• Verified Bearer JWT (iss/aud/exp/sub) &amp; 5-role RBAC</li>
            <li>• PostgreSQL RLS split policies &amp; atomic stock transactions</li>
            <li>• Zod validation, CSP/HSTS/XFO headers, SSRF allowlist &amp; HMAC signatures</li>
          </ul>
        </Card>
        <Card className="p-5 text-xs">
          <h2 className="text-sm font-semibold text-[var(--ink)]">
            Deferred Paid AWS Controls
          </h2>
          <ul className="mt-2 space-y-1.5 text-[var(--muted)]">
            <li>• AWS Amplify Gen 3 / WAF / GuardDuty / KMS remain disabled until instructed</li>
            <li>• Upstash Redis distributed rate limiting activates via env vars</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
