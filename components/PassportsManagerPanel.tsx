"use client";

import { useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { Download, QrCode, ShieldOff } from "lucide-react";
import { DEMO_DRYING_SERIES_FIXTURE, evaluateDryingSeries } from "@/domain";
import { csrfFetch } from "@/lib/csrfFetch";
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

    const res = await csrfFetch("/api/passports", {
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
    const res = await csrfFetch(`/api/passports/${passportToken}/revoke`, {
      method: "POST"
    });
    if (res.ok) {
      setRevoked(true);
      setNotice("Passport revoked. The buyer link now reveals zero lot information.");
    }
  }

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="TRACEABILITY · MIRCHIPASSPORT"
        title={lang === "te" ? "లాట్ పాస్‌పోర్ట్‌లు (QR)" : "Lot Passports"}
        subtitle={
          lang === "te"
            ? "కొనుగోలుదారులకు అనుమతితో చూపించే డిజిటల్ వివరాలు — అప్పులు & ఫోన్ నంబర్లు పూర్తిగా దాచబడతాయి"
            : "Issue clean, revocable buyer traceability documents. Private farmer debts, loans, and phone numbers are strictly excluded."
        }
        action={
          <Link
            href="/scan"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
          >
            <QrCode className="h-3.5 w-3.5 text-[var(--mirchi)]" />
            <span>{lang === "te" ? "రైతు QR స్కానర్ తెరువు" : "Open Farmer QR Scanner"}</span>
          </Link>
        }
      />

      {session.defaultPassportToken && (
        <AlertBanner tone="success" title="Signed-in Test Farmer Passport Active">
          Your active test profile already has historical passport{" "}
          <code className="font-semibold">{session.defaultPassportToken}</code>.{" "}
          <Link href={`/p/${session.defaultPassportToken}`} className="font-semibold underline">
            View Full Traceability Document
          </Link>{" "}
          or{" "}
          <Link href="/scan" className="font-semibold underline">
            Scan in QR Console
          </Link>
          .
        </AlertBanner>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 sm:p-6 lg:col-span-6">
          <h2 className="border-b border-[var(--border)] pb-3 text-base font-semibold text-[var(--ink)]">
            Configure Consented Buyer Snapshot
          </h2>

          <div className="mt-4 space-y-4">
            <FieldInput
              label="Public Lot Identifier"
              value={lotAlias}
              onChange={(e) => setLotAlias(e.target.value)}
            />

            <div className="space-y-2.5 text-sm text-[var(--ink)]">
              <label className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={includeMeter}
                  onChange={(e) => setIncludeMeter(e.target.checked)}
                />
                <span>Include independently measured meter reading (12.1%)</span>
              </label>
              <label className="flex items-center gap-2.5">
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

            <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5 text-xs leading-relaxed text-[var(--muted)]">
              <strong className="text-[var(--ink)]">Strictly Private (Excluded):</strong> Farmer debts, loan obligations, contact numbers, residential address, and floor prices.
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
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

        {/* Archival Passport Preview */}
        <Card className="border-[var(--sand)] bg-[#F7F3EA] p-6 text-[#1C211D] dark:border-[var(--border)] dark:bg-[var(--bg-surface)] dark:text-[var(--ink)] lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--mirchi)]">
                ARCHIVAL TRACEABILITY PREVIEW
              </p>
              <h2 className="mt-1 font-serif-display text-2xl">{lotAlias}</h2>
            </div>
            <StatusBadge
              tone={revoked ? "danger" : passportToken ? "success" : "neutral"}
              label={revoked ? "Revoked" : passportToken ? "Active" : "Preview"}
            />
          </div>

          {qrDataUrl ? (
            <div className="mt-6 flex flex-col items-center gap-4 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUrl}
                alt="Buyer QR Lot Passport"
                className="h-44 w-44 rounded-[10px] border border-[var(--border)] bg-white p-2.5"
              />
              <div className="flex flex-wrap justify-center gap-2">
                <a
                  href={qrDataUrl}
                  download="mirchiiq-lot-passport.png"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download QR PNG</span>
                </a>
                {passportToken && (
                  <Link
                    href={`/p/${passportToken}`}
                    className="inline-flex min-h-[40px] items-center rounded-[8px] bg-[var(--forest)] px-3.5 text-xs font-medium text-[#FAF8F3]"
                  >
                    Open Buyer Document →
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-8 rounded-[10px] border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted)]">
              Configure consented fields on the left and click <strong>Generate Buyer Passport</strong> to preview the QR traceability record.
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
