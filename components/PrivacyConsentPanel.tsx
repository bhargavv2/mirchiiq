"use client";

import { useState } from "react";
import { LanguageCode } from "@/domain";
import { BILINGUAL_PRIVACY_NOTICE } from "@/security/privacy";

interface PrivacyConsentPanelProps {
  lang: LanguageCode;
}

export function PrivacyConsentPanel({ lang }: PrivacyConsentPanelProps) {
  const notice = lang === "te" ? BILINGUAL_PRIVACY_NOTICE.te : BILINGUAL_PRIVACY_NOTICE.en;
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [consentGranted, setConsentGranted] = useState(false);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#DCD7CC] bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-bold text-[#113127]">{notice.title}</h1>
          <span className="rounded-full bg-[#F1F6F3] px-3 py-1 text-xs font-semibold text-[#113127]">
            Version {BILINGUAL_PRIVACY_NOTICE.version}
          </span>
        </div>

        <p className="mt-3 text-sm text-[#1A1F1C]">{notice.summary}</p>

        <ul className="mt-4 space-y-2 rounded-lg border border-[#D4E2DC] bg-[#F1F6F3] p-4 text-sm text-[#113127]">
          {notice.rights.map((r, i) => (
            <li key={i}>• {r}</li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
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
            className="focus-ring rounded-lg bg-[#113127] px-4 py-2 text-xs font-semibold text-white"
          >
            {consentGranted
              ? lang === "te"
                ? "అనుమతి రద్దు చేయి"
                : "Withdraw Consent"
              : lang === "te"
              ? "నియంత్రిత అనుమతి ఇవ్వు"
              : "Grant Scoped Consent"}
          </button>

          <button
            type="button"
            onClick={() => {
              if (typeof sessionStorage !== "undefined") sessionStorage.clear();
              setStatusMessage(
                lang === "te"
                  ? "ఈ పరికరంలోని అతిథి సెషన్ డేటా క్లియర్ చేయబడింది."
                  : "Local guest session data cleared from this device."
              );
            }}
            className="focus-ring rounded-lg border border-[#B8332A] bg-white px-4 py-2 text-xs font-semibold text-[#B8332A]"
          >
            {lang === "te"
              ? "పరికర డేటా తొలగించు"
              : "Purge Local Device Data"}
          </button>
        </div>

        {statusMessage && (
          <p className="mt-3 rounded bg-[#FAF8F4] px-3 py-2 text-xs font-medium text-[#113127]">
            {statusMessage}
          </p>
        )}
      </section>
    </div>
  );
}
