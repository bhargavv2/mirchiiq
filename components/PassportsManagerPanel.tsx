"use client";

import { useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { Download, QrCode, ShieldOff } from "lucide-react";
import { DEMO_DRYING_SERIES_FIXTURE, evaluateDryingSeries } from "@/domain";
import { useApp } from "./AppContext";
import {
  AlertBanner,
  Button,
  Card,
  FieldInput,
  PageHeader,
  StatusBadge
} from "./ui";

export function PassportsManagerPanel() {
  const { lang, session } = useApp();
  const estimate = evaluateDryingSeries(DEMO_DRYING_SERIES_FIXTURE);

  const [lotAlias, setLotAlias] = useState("Guntur Teja Lot #01 (Consented Snapshot)");
  const [includeMeter, setIncludeMeter] = useState(true);
  const [includeMoistureEst, setIncludeMoistureEst] = useState(true);
  const [passportToken, setPassportToken] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [revoked, setRevoked] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleGenerate() {
    setNotice(null);
    setRevoked(false);

    if (!session.authenticated) {
      const previewPayload = JSON.stringify({
        previewOnly: true,
        lotAlias,
        variety: "Teja",
        meterPct: includeMeter ? 12.1 : null,
        estimatedPct: includeMoistureEst ? estimate.estimatedMoisturePct : null,
        note: "Preview only. Sign in to issue a persisted revocable buyer link."
      });
      const qr = await QRCode.toDataURL(previewPayload, { width: 200, margin: 1 });
      setQrDataUrl(qr);
      setPassportToken(null);
      setNotice(
        "Generated local preview QR. Sign in with a verified account to issue a persisted, server-revocable link."
      );
      return;
    }

    const res = await fetch("/api/passports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lotId: "demo-lot-60-teja",
        expiresInHours: 168,
        publicFields: {
          lotAlias,
          variety: "Teja",
          cropYear: 2026,
          cropStatus: "new_crop",
          stalkStatus: "with_stalk",
          bagCount: 60,
          recordedDates: DEMO_DRYING_SERIES_FIXTURE.readings.map((r) =>
            r.capturedAtUtc.slice(0, 10)
          ),
          dryingMethodSummary:
            "Labelled tray weight tracking (wet-basis software estimate; advisory only)",
          latestMoistureEstimatePct: includeMoistureEst
            ? estimate.estimatedMoisturePct
            : null,
          latestMeterReadingPct: includeMeter ? 12.1 : null,
          evidenceStatus: estimate.status,
          missingTests: [
            "Laboratory aflatoxin test not recorded (no tray reading detects aflatoxin)"
          ]
        }
      })
    });
    const json = await res.json();
    if (!res.ok) {
      setNotice(json.error ?? "Unable to issue passport.");
      return;
    }
    setPassportToken(json.token);
    const shareUrl = `${window.location.origin}/p/${json.token}`;
    const qr = await QRCode.toDataURL(shareUrl, { width: 200, margin: 1 });
    setQrDataUrl(qr);
  }

  async function handleRevoke() {
    if (!passportToken) return;
    const res = await fetch(`/api/passports/${passportToken}/revoke`, {
      method: "POST"
    });
    if (res.ok) {
      setRevoked(true);
      setNotice("Passport revoked. The buyer link now reveals zero lot information.");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={lang === "te" ? "లాట్ పాస్‌పోర్ట్‌లు (QR)" : "Lot Passports"}
        subtitle={
          lang === "te"
            ? "కొనుగోలుదారులకు అనుమతితో చూపించే డిజిటల్ వివరాలు — అప్పులు & ఫోన్ నంబర్లు పూర్తిగా దాచబడతాయి"
            : "Consented buyer traceability documents. Private debts, obligations, and contact numbers are strictly excluded."
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            Configure Public Buyer Snapshot
          </h2>

          <div className="mt-4 space-y-4">
            <FieldInput
              label="Public Lot Identifier"
              value={lotAlias}
              onChange={(e) => setLotAlias(e.target.value)}
            />

            <div className="space-y-2 text-sm text-[var(--ink)]">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeMeter}
                  onChange={(e) => setIncludeMeter(e.target.checked)}
                />
                <span>Include independently measured meter reading (12.1%)</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeMoistureEst}
                  onChange={(e) => setIncludeMoistureEst(e.target.checked)}
                />
                <span>
                  Include software wet-basis estimate ({estimate.estimatedMoisturePct}%)
                </span>
              </label>
            </div>

            <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--muted)]">
              <strong>Always Private:</strong> Farmer debts, obligations, loans, phone number, residential address, and selling floor price.
            </div>

            <div className="flex flex-wrap gap-2">
              <Button onClick={handleGenerate}>
                <QrCode className="h-4 w-4" />
                <span>Generate Buyer Passport</span>
              </Button>
              {passportToken && !revoked && (
                <Button variant="danger" onClick={handleRevoke}>
                  <ShieldOff className="h-4 w-4" />
                  <span>Revoke Passport</span>
                </Button>
              )}
            </div>

            {notice && <AlertBanner tone="info">{notice}</AlertBanner>}
          </div>
        </Card>

        <Card className="flex flex-col items-center justify-center p-6 text-center lg:col-span-6">
          {qrDataUrl && !revoked ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUrl}
                alt="Buyer Lot QR Passport"
                className="h-48 w-48 rounded-xl border border-[var(--border)] bg-white p-2"
              />
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <StatusBadge
                  tone={passportToken ? "success" : "warning"}
                  label={passportToken ? "Published & Active" : "Local Preview Only"}
                />
              </div>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <a
                  href={qrDataUrl}
                  download="mirchiiq-passport-qr.png"
                  className="focus-ring inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--border)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
                >
                  <Download className="h-4 w-4" />
                  <span>Download QR</span>
                </a>
                {passportToken && (
                  <Link
                    href={`/p/${passportToken}`}
                    target="_blank"
                    className="focus-ring inline-flex min-h-[40px] items-center rounded-lg bg-[var(--forest)] px-3 text-xs font-medium text-white"
                  >
                    Open Buyer View →
                  </Link>
                )}
              </div>
            </>
          ) : revoked ? (
            <StatusBadge tone="error" label="Passport Revoked" />
          ) : (
            <p className="text-sm text-[var(--muted)]">
              Select consented fields on the left and click Generate Buyer Passport.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
