"use client";

import { useState } from "react";
import { LanguageCode } from "@/domain";

interface SecurityCenterPanelProps {
  lang: LanguageCode;
}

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

export function SecurityCenterPanel({ lang }: SecurityCenterPanelProps) {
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
      <section className="rounded-xl border border-[#DCD7CC] bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-[#113127]">
              {lang === "te"
                ? "MirchiIQ సెక్యూరిటీ సెంటర్ (OWASP ASVS Level 2)"
                : "MirchiIQ Security Center (OWASP ASVS Level 2 Baseline)"}
            </h1>
            <p className="mt-1 text-xs text-[#55615C]">
              Restricted administrative audit view. AWS paid services remain disabled until production deployment is explicitly requested.
            </p>
          </div>
          <button
            type="button"
            onClick={loadRestrictedOverview}
            className="focus-ring rounded-lg bg-[#113127] px-4 py-2 text-xs font-semibold text-white"
          >
            Check Admin Audit Feed
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-[#B8332A] bg-[#FCECEB] p-3 text-sm font-medium text-[#5F1813]"
          >
            {error}
          </div>
        )}

        {data && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg bg-[#FAF8F4] p-3">
                <div className="text-xs text-[#55615C]">Audit Chain Integrity</div>
                <div className="text-lg font-bold text-[#113127]">
                  {data.auditChainIntegrityValid ? "Verified" : "Broken"}
                </div>
              </div>
              <div className="rounded-lg bg-[#FAF8F4] p-3">
                <div className="text-xs text-[#55615C]">Critical Alerts</div>
                <div className="text-lg font-bold text-[#B8332A]">
                  {data.counts.criticalAlerts}
                </div>
              </div>
              <div className="rounded-lg bg-[#FAF8F4] p-3">
                <div className="text-xs text-[#55615C]">Denied Requests</div>
                <div className="text-lg font-bold text-[#113127]">
                  {data.counts.deniedRequests}
                </div>
              </div>
              <div className="rounded-lg bg-[#FAF8F4] p-3">
                <div className="text-xs text-[#55615C]">Recent Events</div>
                <div className="text-lg font-bold text-[#113127]">
                  {data.counts.totalRecentEvents}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#113127] text-white">
                    <th className="px-3 py-2">Time</th>
                    <th className="px-3 py-2">Action</th>
                    <th className="px-3 py-2">Outcome</th>
                    <th className="px-3 py-2">Reason</th>
                    <th className="px-3 py-2">Severity</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentEvents.map((ev) => (
                    <tr key={ev.eventId} className="border-b border-[#E7E2D8]">
                      <td className="px-3 py-2">{ev.timestamp}</td>
                      <td className="px-3 py-2 font-semibold">{ev.action}</td>
                      <td className="px-3 py-2">{ev.outcome}</td>
                      <td className="px-3 py-2">{ev.reasonCode}</td>
                      <td className="px-3 py-2">{ev.severity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#E7E2D8] pt-4 text-xs sm:grid-cols-2">
          <div className="rounded-lg border border-[#D4E2DC] bg-[#F1F6F3] p-3">
            <div className="font-bold text-[#113127]">Application Controls Active</div>
            <ul className="mt-1 space-y-1 text-[#1A1F1C]">
              <li>• 15+ char passwords, scrypt hashing, HttpOnly SameSite cookies</li>
              <li>• 5-role RBAC + PostgreSQL split RLS policies + tenant isolation</li>
              <li>• Zod schema validation, CSP/HSTS/XFO headers, SSRF allowlist</li>
              <li>• Server-side financial recomputation & HMAC decision signatures</li>
            </ul>
          </div>
          <div className="rounded-lg border border-[#DCD7CC] bg-[#FAF8F4] p-3">
            <div className="font-bold text-[#113127]">Deferred Paid AWS Controls</div>
            <ul className="mt-1 space-y-1 text-[#55615C]">
              <li>• AWS Amplify Gen 3 provisioning: waiting for user approval</li>
              <li>• AWS WAF / GuardDuty / Security Hub / KMS: disabled by default</li>
              <li>• Managed Secrets Manager & Budgets: configured at Amplify launch</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
