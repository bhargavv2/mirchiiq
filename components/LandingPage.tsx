"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Database,
  LineChart,
  ShieldCheck,
  ThermometerSun
} from "lucide-react";
import {
  calculateHoldTheHeat,
  evaluateBagSplit,
  formatINR,
  SIXTY_BAG_TEJA_FIXTURE,
  solveBreakEvenPrice
} from "@/domain";
import { useApp } from "./AppContext";
import { COPY } from "@/lib/i18n";
import { AppShell } from "./AppShell";
import { Card, StatusBadge } from "./ui";

export function LandingPage() {
  const { lang } = useApp();
  const c = COPY[lang];
  const [previewBags, setPreviewBags] = useState(23);

  const demoSummary = useMemo(() => calculateHoldTheHeat(SIXTY_BAG_TEJA_FIXTURE), []);
  const split = useMemo(
    () => evaluateBagSplit(SIXTY_BAG_TEJA_FIXTURE, previewBags),
    [previewBags]
  );
  const breakEven = useMemo(
    () => solveBreakEvenPrice(SIXTY_BAG_TEJA_FIXTURE, previewBags),
    [previewBags]
  );

  const faqs =
    lang === "te"
      ? [
          {
            q: "MirchiIQ వాడటానికి ఖాతా (Account) తప్పనిసరా?",
            a: "కాదు. మీరు సైన్ ఇన్ లేకుండానే ప్రైవేట్‌గా అమ్మకం-నిల్వ లెక్కలు చేసుకోవచ్చు. మీ డబ్బు వివరాలు ఫోన్ మెమరీలో మాత్రమే ఉంటాయి."
          },
          {
            q: "భవిష్యత్తులో మిర్చి ధర ఎంత పెరుగుతుందో MirchiIQ చెబుతుందా?",
            a: "MirchiIQ ధరలను ఊహించి హామీ ఇవ్వదు. మీ అప్పు/గడువు తేదీకి ఎన్ని బస్తాలు అమ్మాలో మరియు మిగిలిన బస్తాలకు నిల్వ ఖర్చుల తర్వాత కనీసం ఎంత ధర (Break-even) రావాలో ఖచ్చితంగా లెక్కిస్తుంది."
          },
          {
            q: "కొనుగోలుదారు QR పాస్‌పోర్ట్‌లో నా అప్పుల వివరాలు కనిపిస్తాయా?",
            a: "ఎప్పటికీ కనిపించవు. పాస్‌పోర్ట్‌లో మీరు ఎంచుకున్న రకం, తేమ మరియు ఎండబెట్టే వివరాలు మాత్రమే ఉంటాయి; అప్పులు, ఫోన్ నంబర్లు పూర్తిగా గోప్యంగా ఉంటాయి."
          }
        ]
      : [
          {
            q: "Do farmers need an account to calculate a sell-vs-store split?",
            a: "No. Private calculations work immediately without signing in. Financial inputs stay in browser memory unless you explicitly save them."
          },
          {
            q: "Does MirchiIQ predict future chilli prices?",
            a: "No. MirchiIQ never promises price recovery. It calculates the exact bag split needed for your cash deadline and the break-even price required for stored bags."
          },
          {
            q: "Can buyers see my debts or obligations in the QR passport?",
            a: "Never. Consented QR passports include only lot variety, drying logs, and explicitly shared test status — never cash obligations, loans, or phone numbers."
          }
        ];

  return (
    <AppShell hideSidebarOnLanding>
      {/* Hero */}
      <section className="border-b border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:py-16">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-1 text-xs font-medium text-[var(--forest)]">
              <span className="h-2 w-2 rounded-full bg-[var(--mirchi)]" />
              <span>Guntur · Andhra Pradesh · {c.tagline}</span>
            </div>

            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
              {c.heroTitle}
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--muted)]">
              {c.heroSubtitle}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/sell-or-store"
                className="focus-ring inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[var(--forest)] px-5 text-sm font-medium text-white hover:bg-[var(--forest-hover)]"
              >
                <span>{c.startPlanning}</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
              <Link
                href="/demo"
                className="focus-ring inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-5 text-sm font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
              >
                <span>{c.tryDemo}</span>
              </Link>
            </div>

            <p className="mt-4 text-xs text-[var(--muted)]">
              {lang === "te"
                ? "తెలుగు మరియు ఇంగ్లీష్‌లో • ఆఫ్‌లైన్ లెక్కలు • ఖాతా అవసరం లేదు"
                : "Bilingual Telugu & English • Offline-ready calculator • No account required"}
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)]">
              <Image
                src="/images/guntur-chilli-hero.jpg"
                alt="Sun-drying crimson Guntur red chillies spread on woven mats in morning sunlight"
                width={1400}
                height={788}
                priority
                className="h-auto w-full object-cover"
              />
              <div className="flex items-center justify-between border-t border-[var(--border)] bg-[var(--bg-surface)] px-4 py-2 text-[11px] text-[var(--muted)]">
                <span>
                  {lang === "te"
                    ? "గుంటూరు మిర్చి కళ్ళం ఎండబెట్టే దృశ్యం (సంపాదకీయ చిత్రం)"
                    : "Guntur chilli sun-drying yard (AI-generated editorial illustration)"}
                </span>
                <span>MirchiIQ</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem + 3 Capabilities */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">
            {lang === "te"
              ? "మార్కెట్ యార్డులో అసలు సమస్య ధర ఊహించడం కాదు — గడువులోగా నగదు సర్దుబాటు."
              : "At the market yard, the real decision is cash timing, not guessing future prices."}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
            {lang === "te"
              ? "రైతుకు ఈ వారంలోనే డబ్బు అవసరం ఉన్నప్పుడు, అమ్మకం ఖర్చులు, కోల్డ్ స్టోరేజ్ అద్దె మరియు బరువు తగ్గుదల కలిపి లెక్కిస్తేనే సరైన నిర్ణయం తెలుస్తుంది."
              : "When harvest payments are due this week, upfront cold-storage rent, buyer settlement delays, and storage shrinkage decide how many bags must be sold now."}
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="p-5">
            <Calculator className="h-5 w-5 text-[var(--forest)]" strokeWidth={1.75} />
            <h3 className="mt-3 text-base font-semibold text-[var(--ink)]">
              {lang === "te" ? "అమ్మకం vs నిల్వ నిర్ణయం" : "Selling Decisions"}
            </h3>
            <p className="mt-1.5 text-sm text-[var(--muted)]">
              {lang === "te"
                ? "మీ నగదు గడువుకు కనీసం ఎన్ని బస్తాలు అమ్మాలో మరియు మిగిలిన బస్తాలకు రావాల్సిన బ్రేక్-ఈవెన్ ధరను లెక్కిస్తుంది."
                : "Finds the exact whole-bag split covering your payment deadline and the future break-even price for stored bags."}
            </p>
          </Card>

          <Card className="p-5">
            <ThermometerSun className="h-5 w-5 text-[var(--mirchi)]" strokeWidth={1.75} />
            <h3 className="mt-3 text-base font-semibold text-[var(--ink)]">
              {lang === "te" ? "కళ్ళం ఎండబెట్టే రక్షణ" : "Drying Protection"}
            </h3>
            <p className="mt-1.5 text-sm text-[var(--muted)]">
              {lang === "te"
                ? "ట్రే బరువు, మీటర్ రీడింగ్ మరియు IST వర్షపు హెచ్చరికలను విడివిడిగా నమోదు చేస్తుంది."
                : "Tracks labelled tray weight loss, separates meter readings from software estimates, and shows IST rain advisories."}
            </p>
          </Card>

          <Card className="p-5">
            <LineChart className="h-5 w-5 text-[var(--leaf)]" strokeWidth={1.75} />
            <h3 className="mt-3 text-base font-semibold text-[var(--ink)]">
              {lang === "te" ? "మార్కెట్ ధరల స్పష్టత" : "Market Intelligence"}
            </h3>
            <p className="mt-1.5 text-sm text-[var(--muted)]">
              {lang === "te"
                ? "రకాలు మరియు గ్రేడ్‌లను కలపకుండా, ధృవీకరించిన చారిత్రక ధరలను మాత్రమే చూపిస్తుంది."
                : "Keeps varieties and grades separate, surfaces data freshness honestly, and blocks unverified probabilities."}
            </p>
          </Card>
        </div>
      </section>

      {/* Interactive Preview */}
      <section className="border-y border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <StatusBadge
                tone="neutral"
                label={lang === "te" ? "ప్రయోగాత్మక ఉదాహరణ (60 బస్తాలు)" : "Illustrative Example (60 Bags Teja)"}
              />
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[var(--ink)]">
                {lang === "te"
                  ? "బస్తాల విభజన ఎలా పనిచేస్తుందో చూడండి"
                  : "See how bag allocation affects cash and break-even"}
              </h2>
              <p className="mt-2 text-sm text-[var(--muted)]">
                {lang === "te"
                  ? "60 బస్తాలు (ఒక్కొక్కటి 40 కిలోలు), ₹14,000/క్వింటాల్ ఆఫర్, ₹130/బస్తా ముందస్తు అద్దె, ₹1,20,000 కట్టాల్సిన మొత్తం."
                  : "60 bags (40 kg each) at ₹14,000/quintal, ₹130 upfront rent per stored bag, and ₹1,20,000 cash due."}
              </p>

              <div className="mt-5">
                <div className="flex justify-between text-sm font-medium">
                  <span>
                    {lang === "te" ? `ఇప్పుడు అమ్మకం: ${previewBags}` : `Sell now: ${previewBags} bags`}
                  </span>
                  <span className="text-[var(--muted)]">
                    {lang === "te"
                      ? `నిల్వ: ${split.retainedBags} బస్తాలు`
                      : `Store: ${split.retainedBags} bags`}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Preview bags sold now"
                  min={0}
                  max={60}
                  value={previewBags}
                  onChange={(e) => setPreviewBags(Number(e.target.value))}
                  className="mt-2 w-full accent-[var(--forest)]"
                />
              </div>
            </div>

            <div className="lg:col-span-7">
              <Card className="p-5">
                {/* Allocation Bar */}
                <div className="flex h-4 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="bg-[var(--forest)] transition-all"
                    style={{ width: `${(previewBags / 60) * 100}%` }}
                  />
                  <div
                    className="bg-[var(--leaf)]/45 transition-all"
                    style={{ width: `${(split.retainedBags / 60) * 100}%` }}
                  />
                </div>
                <div className="mt-2 flex justify-between text-xs text-[var(--muted)]">
                  <span>Sold now ({previewBags} bags)</span>
                  <span>Stored ({split.retainedBags} bags)</span>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
                  <div>
                    <div className="text-xs text-[var(--muted)]">Cash by deadline</div>
                    <div className="mt-1 text-lg font-semibold text-[var(--ink)]">
                      {formatINR(split.cashByDeadlinePaise)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[var(--muted)]">Deadline status</div>
                    <div className="mt-1">
                      <StatusBadge
                        tone={split.isFeasible ? "success" : "error"}
                        label={
                          split.isFeasible
                            ? `Covered (+${formatINR(split.cushionPaise)})`
                            : `Short ${formatINR(split.shortfallPaise)}`
                        }
                      />
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[var(--muted)]">Break-even price</div>
                    <div className="mt-1 text-lg font-semibold text-[var(--mirchi)]">
                      {breakEven
                        ? `${formatINR(breakEven.wholeRupeeBreakEvenPerQtlPaise)}/qtl`
                        : "—"}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
                  <span>
                    Minimum feasible split:{" "}
                    <strong className="text-[var(--ink)]">
                      {demoSummary.smallestFeasibleBags} bags
                    </strong>
                  </span>
                  <Link
                    href="/demo"
                    className="font-semibold text-[var(--forest)] hover:underline"
                  >
                    Open full interactive demo →
                  </Link>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Sources & FAQ */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--forest)]">
              <Database className="h-4 w-4" strokeWidth={1.75} />
              <span>{lang === "te" ? "పారదర్శక డేటా వనరులు" : "Transparent Data Sources"}</span>
            </div>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--muted)]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--leaf)]" />
                <span>ANGRAU &amp; PJTAU Chilli Market Outlook reference series</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--leaf)]" />
                <span>Data.gov.in / AGMARKNET &amp; Spices Board India production stats</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--leaf)]" />
                <span>Open-Meteo hourly weather (IST) &amp; NASA POWER agroclimatology</span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--leaf)]" />
                <span>OWASP ASVS Level 2 security &amp; India DPDP consent controls</span>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-[var(--ink)]">
              {lang === "te" ? "తరచుగా అడిగే ప్రశ్నలు" : "Frequently Asked Questions"}
            </h2>
            <div className="mt-4 space-y-3">
              {faqs.map((item) => (
                <Card key={item.q} className="p-4">
                  <h3 className="text-sm font-semibold text-[var(--ink)]">{item.q}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                    {item.a}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-[var(--muted)] sm:px-6">
          <div>
            <strong className="text-[var(--ink)]">MirchiIQ</strong> · {c.tagline} · Guntur, Andhra Pradesh
          </div>
          <div className="flex flex-wrap gap-4">
            <Link href="/privacy" className="hover:text-[var(--ink)]">
              Privacy (DPDP)
            </Link>
            <Link href="/security" className="hover:text-[var(--ink)]">
              Security
            </Link>
            <Link href="/help" className="hover:text-[var(--ink)]">
              Contact &amp; Support
            </Link>
            <a
              href="https://github.com/bhargavv2/mirchiiq"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--ink)]"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </AppShell>
  );
}
