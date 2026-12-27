"use client";

import { useState } from "react";
import { BILINGUAL_PRIVACY_NOTICE } from "@/security/privacy";
import { useApp } from "./AppContext";
import { AlertBanner, Button, Card, PageHeader, StatusBadge } from "./ui";

export function PrivacyConsentPanel() {
  const { lang } = useApp();
  const notice = lang === "te" ? BILINGUAL_PRIVACY_NOTICE.te : BILINGUAL_PRIVACY_NOTICE.en;
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [consentGranted, setConsentGranted] = useState(false);

  return (
    <div className="space-y-6">
      <PageHeader
        title={notice.title}
        subtitle="India Digital Personal Data Protection (DPDP) Principles"
        action={
          <StatusBadge
            tone="neutral"
            label={`Version ${BILINGUAL_PRIVACY_NOTICE.version}`}
          />
        }
      />

      <Card className="p-5 sm:p-6">
        <p className="text-sm leading-relaxed text-[var(--ink)]">{notice.summary}</p>

        <ul className="mt-4 space-y-2 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-4 text-sm text-[var(--ink)]">
          {notice.rights.map((r, i) => (
            <li key={i}>• {r}</li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap gap-3">
          <Button
            onClick={() => {
              setConsentGranted((v) => !v);
              setStatusMessage(
                !consentGranted
                  ? lang === "te"
                    ? "సెషన్ అనుమతి నమోదు చేయబడింది (ఎప్పుడైనా రద్దు చేయవచ్చు)."
                    : "Session consent recorded (revocable anytime)."
                  : lang === "te"
                  ? "అనుమతి రద్దు చేయబడింది."
                  : "Consent withdrawn."
              );
            }}
          >
            {consentGranted
              ? lang === "te"
                ? "అనుమతి రద్దు చేయి"
                : "Withdraw Consent"
              : lang === "te"
              ? "నియంత్రిత అనుమతి ఇవ్వు"
              : "Grant Scoped Consent"}
          </Button>

          <Button
            variant="danger"
            onClick={() => {
              if (typeof sessionStorage !== "undefined") sessionStorage.clear();
              setStatusMessage(
                lang === "te"
                  ? "ఈ పరికరంలోని అతిథి సెషన్ డేటా క్లియర్ చేయబడింది."
                  : "Local guest session data cleared from this device."
              );
            }}
          >
            {lang === "te" ? "పరికర డేటా తొలగించు" : "Purge Local Device Data"}
          </Button>
        </div>

        {statusMessage && (
          <div className="mt-4">
            <AlertBanner tone="info">{statusMessage}</AlertBanner>
          </div>
        )}
      </Card>
    </div>
  );
}
