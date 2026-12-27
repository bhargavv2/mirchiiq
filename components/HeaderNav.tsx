"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { LanguageCode } from "@/domain";
import { COPY } from "@/lib/i18n";

interface HeaderNavProps {
  lang: LanguageCode;
  onChangeLang: (lang: LanguageCode) => void;
  largeText: boolean;
  onToggleLargeText: () => void;
}

export function HeaderNav({
  lang,
  onChangeLang,
  largeText,
  onToggleLargeText
}: HeaderNavProps) {
  const pathname = usePathname();
  const c = COPY[lang];

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.body.classList.toggle("large-text", largeText);
      document.documentElement.lang = lang;
    }
  }, [largeText, lang]);

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  const links = [
    { href: "/", label: c.navCalculator },
    { href: "/demo", label: c.navDemo },
    { href: "/drying", label: c.navDrying },
    { href: "/evidence", label: c.navEvidence },
    { href: "/privacy", label: lang === "te" ? "గోప్యత (DPDP)" : "Privacy" },
    { href: "/security", label: lang === "te" ? "సెక్యూరిటీ" : "Security" }
  ];

  return (
    <header className="border-b border-[#DCD7CC] bg-[#113127] text-white">
      <div className="mx-auto max-w-5xl px-3 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <Link
              href="/"
              className="focus-ring inline-flex items-center gap-2 text-lg font-bold tracking-tight text-white"
            >
              <span
                aria-hidden="true"
                className="inline-block h-3 w-3 rounded-full bg-[#E54D3E]"
              />
              {c.appName}
            </Link>
            <p className="text-xs text-[#C7D7D0]">{c.tagline}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Language selection"
              className="inline-flex rounded-md border border-[#2C5A4B] bg-[#0B231B] p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => onChangeLang("te")}
                aria-pressed={lang === "te"}
                className={`focus-ring rounded px-2.5 py-1 font-semibold transition ${
                  lang === "te"
                    ? "bg-[#B8332A] text-white"
                    : "text-[#D4E2DC] hover:text-white"
                }`}
              >
                తెలుగు
              </button>
              <button
                type="button"
                onClick={() => onChangeLang("en")}
                aria-pressed={lang === "en"}
                className={`focus-ring rounded px-2.5 py-1 font-semibold transition ${
                  lang === "en"
                    ? "bg-[#B8332A] text-white"
                    : "text-[#D4E2DC] hover:text-white"
                }`}
              >
                English
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleLargeText}
              aria-pressed={largeText}
              className="focus-ring rounded border border-[#2C5A4B] bg-[#0B231B] px-2.5 py-1 text-xs font-medium text-[#D4E2DC] hover:bg-[#1B4739]"
            >
              {c.largeTextLabel}: {largeText ? "ON" : "OFF"}
            </button>
          </div>
        </div>

        <nav
          aria-label="Primary navigation"
          className="mt-3 flex flex-wrap gap-1.5 border-t border-[#1F4A3C] pt-2.5"
        >
          {links.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`focus-ring rounded-md px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? "bg-[#FAF8F4] text-[#113127]"
                    : "bg-[#1B4739] text-[#E6EFEA] hover:bg-[#255A49]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
