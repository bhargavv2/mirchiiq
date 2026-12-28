"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CloudRain,
  Languages,
  Moon,
  QrCode,
  Scale,
  ShieldCheck,
  Sprout,
  Sun,
  Warehouse
} from "lucide-react";
import {
  calculateHoldTheHeat,
  DEMO_DRYING_SERIES_FIXTURE,
  evaluateDryingSeries,
  formatINR,
  HoldTheHeatInput,
  SIXTY_BAG_TEJA_FIXTURE
} from "@/domain";
import { useApp } from "./AppContext";
import { BrandLogo, ChilliSackIcon, DryingYardPattern } from "./BrandLogo";
import { Button, StatusBadge } from "./ui";

const COMPACT_MARKET_SERIES = [
  { label: "Oct", price: 13200 },
  { label: "Nov", price: 13650 },
  { label: "Dec", price: 13900 },
  { label: "Jan", price: 14100 },
  { label: "Feb", price: 14650 },
  { label: "Mar", price: 14200 }
];

export function LandingPage() {
  const { lang, setLang, theme, toggleTheme } = useApp();
  const [demoOfferRupees, setDemoOfferRupees] = useState(14000);
  const [demoCashRupees, setDemoCashRupees] = useState(120000);

  const liveDemo = useMemo(() => {
    const custom: HoldTheHeatInput = {
      ...SIXTY_BAG_TEJA_FIXTURE,
      offer: {
        ...SIXTY_BAG_TEJA_FIXTURE.offer,
        enteredQuotePaise: demoOfferRupees * 100,
        pricePerQtlPaise: demoOfferRupees * 100
      },
      obligations: [
        {
          obligationId: "demo-cash",
          label: "Urgent farm dues",
          amountDuePaise: demoCashRupees * 100,
          dueDate: "2026-12-31"
        }
      ]
    };
    return calculateHoldTheHeat(custom);
  }, [demoOfferRupees, demoCashRupees]);

  const dryingPreview = useMemo(
    () => evaluateDryingSeries(DEMO_DRYING_SERIES_FIXTURE),
    []
  );

  const sellNowBags = liveDemo.smallestFeasibleBags ?? 60;
  const storeBags = Math.max(0, 60 - sellNowBags);

  const journeySteps =
    lang === "te"
      ? [
          { step: "పంట", en: "Harvest", icon: Sprout, desc: "రకం, బస్తాలు మరియు నికర బరువు నమోదు." },
          { step: "ఆరబెట్టు", en: "Dry", icon: CloudRain, desc: "కల్లం వాతావరణం మరియు తేమ అంచనా." },
          { step: "మార్కెట్", en: "Understand", icon: BarChart3, desc: "గుంటూరు ధరలు మరియు కమీషన్ కోతలు." },
          { step: "నిర్ణయం", en: "Decide", icon: Scale, desc: "తక్షణ ఖర్చులకు కనీసం ఎన్ని బస్తాలు అమ్మాలో గణన." },
          { step: "నిల్వ / అమ్మకం", en: "Store or Sell", icon: Warehouse, desc: "డబుల్-సెల్లింగ్ లేకుండా కోల్డ్ స్టోరేజ్ లేదా విక్రయం." },
          { step: "పాస్‌పోర్ట్", en: "Trace", icon: QrCode, desc: "కొనుగోలుదారులకు సురక్షిత QR పత్రం." }
        ]
      : [
          { step: "Harvest", en: "01", icon: Sprout, desc: "Record variety, bag count, and net weight." },
          { step: "Dry", en: "02", icon: CloudRain, desc: "Monitor 24h rain risk and drying weight curve." },
          { step: "Understand", en: "03", icon: BarChart3, desc: "Compare Guntur mandi quotes net of deductions." },
          { step: "Decide", en: "04", icon: Scale, desc: "Solve minimum bags needed to clear urgent dues." },
          { step: "Store or Sell", en: "05", icon: Warehouse, desc: "Execute conserved inventory split without overlap." },
          { step: "Trace", en: "06", icon: QrCode, desc: "Publish consent-scoped buyer MirchiPassport." }
        ];

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink)]">
      {/* Restrained sticky editorial header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg-canvas)]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-8">
          <Link href="/" className="focus-ring shrink-0 rounded-[8px]">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-7 text-sm text-[var(--muted)] lg:flex">
            <a href="#how-it-works" className="hover:text-[var(--ink)] transition-colors">
              {lang === "te" ? "పనిచేసే విధానం" : "How It Works"}
            </a>
            <a href="#narrative" className="hover:text-[var(--ink)] transition-colors">
              {lang === "te" ? "ప్రధాన విభాగాలు" : "Features"}
            </a>
            <a href="#market-intel" className="hover:text-[var(--ink)] transition-colors">
              {lang === "te" ? "మార్కెట్ సమాచారం" : "Market Intelligence"}
            </a>
            <a href="#transparency" className="hover:text-[var(--ink)] transition-colors">
              {lang === "te" ? "పారదర్శకత" : "About"}
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === "te" ? "en" : "te")}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-2 text-xs font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)] focus-ring sm:gap-1.5 sm:px-3"
            >
              <Languages className="h-3.5 w-3.5 text-[var(--mirchi)]" />
              <span>{lang === "te" ? "EN" : "తెలుగు"}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink)] hover:bg-[var(--bg-subtle)] focus-ring"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link href="/login" className="hidden sm:inline-block">
              <Button variant="ghost" size="sm">
                {lang === "te" ? "సైన్ ఇన్" : "Sign In"}
              </Button>
            </Link>

            <Link href="/sell-or-store">
              <Button variant="primary" size="sm" className="px-2.5 sm:px-3.5">
                <span className="hidden sm:inline">
                  {lang === "te" ? "ప్రారంభించండి" : "Get Started"}
                </span>
                <span className="sm:hidden">
                  {lang === "te" ? "ప్రారంభం" : "Start"}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Asymmetrical Editorial Hero (Zero Photographs) */}
      <section className="relative overflow-hidden border-b border-[var(--border)]">
        <div className="pointer-events-none absolute right-0 top-0 h-full w-1/2 text-[var(--sand)] opacity-60">
          <DryingYardPattern className="h-full w-full" />
        </div>

        <div className="relative mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-12 px-4 py-14 sm:px-8 lg:grid-cols-12 lg:py-24">
          {/* Left Narrative */}
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--mirchi)]">
              {lang === "te"
                ? "గుంటూరు మూలాలతో · రైతుల కోసం నిర్మాణం"
                : "ROOTED IN GUNTUR. BUILT FOR FARMERS."}
            </p>

            <h1 className="hero-display mt-5 font-normal text-[var(--ink)]">
              {lang === "te" ? (
                <>
                  ప్రతి బస్తాకు.
                  <br />
                  <span className="italic text-[var(--mirchi)]">మెరుగైన నిర్ణయం.</span>
                </>
              ) : (
                <>
                  Every bag.
                  <br />
                  <span className="italic text-[var(--mirchi)]">A better decision.</span>
                </>
              )}
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-[var(--muted)] sm:text-[17px]">
              {lang === "te"
                ? "మీ మిర్చి పంటను కాపాడుకోండి, మార్కెట్ ధరల వాస్తవ నికర విలువను అర్థం చేసుకోండి, ఎప్పుడు అమ్మాలో లేదా నిల్వ చేయాలో ఖచ్చితంగా నిర్ణయించుకోండి."
                : "Protect your harvest, understand the market and make informed decisions about when to sell or store your chillies."}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/sell-or-store">
                <Button variant="primary" size="lg">
                  <span>{lang === "te" ? "పంట ప్రణాళిక చేయండి" : "Plan Your Harvest"}</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/demo">
                <Button variant="secondary" size="lg">
                  <span>{lang === "te" ? "లైవ్ డెమో చూడండి" : "Explore Live Demo"}</span>
                </Button>
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-4 border-t border-[var(--border)] pt-6 max-w-lg">
              <div>
                <p className="text-xs text-[var(--muted)]">
                  {lang === "te" ? "గణన ప్రమాణం" : "Ledger Unit"}
                </p>
                <p className="mt-1 text-sm font-semibold tabular-nums text-[var(--ink)]">
                  Integer Paise
                </p>
              </div>
              <div className="border-l border-[var(--border)] pl-4">
                <p className="text-xs text-[var(--muted)]">
                  {lang === "te" ? "భాషలు" : "Languages"}
                </p>
                <p className="mt-1 text-sm font-semibold text-[var(--ink)]">
                  తెలుగు · EN
                </p>
              </div>
              <div className="border-l border-[var(--border)] pl-4">
                <p className="text-xs text-[var(--muted)]">
                  {lang === "te" ? "భద్రత" : "Security"}
                </p>
                <p className="mt-1 text-sm font-semibold text-[var(--ink)]">
                  ASVS L2 · RLS
                </p>
              </div>
            </div>
          </div>

          {/* Right Interactive Decision Instrument */}
          <div className="lg:col-span-6">
            <div className="rounded-[16px] border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[0_20px_50px_-24px_rgba(28,33,29,0.14)] sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                    {lang === "te"
                      ? "ప్రదర్శన గణన · తేజ 60 బస్తాలు"
                      : "ILLUSTRATIVE DEMO · TEJA 60 BAGS"}
                  </p>
                  <h2 className="mt-1 font-serif-display text-2xl text-[var(--ink)]">
                    {lang === "te"
                      ? `${sellNowBags} బస్తాలు అమ్మండి · ${storeBags} బస్తాలు నిల్వ`
                      : `Sell ${sellNowBags} bags · Store ${storeBags} bags`}
                  </h2>
                </div>
                <StatusBadge tone="neutral" label="Demo Benchmark" />
              </div>

              {/* Minimal vector chilli-sack grid */}
              <div className="mt-5">
                <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[var(--mirchi)]">
                    <span className="h-2 w-2 rounded-full bg-[var(--mirchi)]" />
                    {lang === "te" ? `తక్షణ అమ్మకం (${sellNowBags})` : `Sell now (${sellNowBags})`}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-[var(--leaf)]">
                    <span className="h-2 w-2 rounded-full bg-[var(--leaf)]" />
                    {lang === "te" ? `కోల్డ్ స్టోరేజ్ (${storeBags})` : `Store (${storeBags})`}
                  </span>
                </div>

                {/* Proportional 20-unit representative sack strip */}
                <div
                  className="mt-3 grid grid-cols-10 gap-1.5 sm:grid-cols-12"
                  aria-label={`Sell ${sellNowBags} of 60 bags and store ${storeBags} bags`}
                >
                  {Array.from({ length: 24 }).map((_, idx) => {
                    const ratioThreshold = Math.round((sellNowBags / 60) * 24);
                    const isSell = idx < ratioThreshold;
                    return (
                      <div key={idx} className="flex justify-center">
                        <ChilliSackIcon
                          variant={isSell ? "sell" : "store"}
                          className="h-6 w-5 transition-all duration-200"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Interactive sliders wired to pure domain HoldTheHeat */}
              <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[var(--border)] pt-5 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--muted)]">
                      {lang === "te" ? "కొనుగోలు ధర (/క్విం.)" : "Buyer Offer (/qtl)"}
                    </span>
                    <span className="font-semibold tabular-nums text-[var(--ink)]">
                      ₹{demoOfferRupees.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={11000}
                    max={18500}
                    step={250}
                    value={demoOfferRupees}
                    onChange={(e) => setDemoOfferRupees(Number(e.target.value))}
                    aria-label="Illustrative buyer offer per quintal"
                    className="mirchi-slider mt-2 w-full"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--muted)]">
                      {lang === "te" ? "తక్షణ నగదు అవసరం" : "Urgent Cash Need"}
                    </span>
                    <span className="font-semibold tabular-nums text-[var(--ink)]">
                      ₹{demoCashRupees.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={40000}
                    max={240000}
                    step={10000}
                    value={demoCashRupees}
                    onChange={(e) => setDemoCashRupees(Number(e.target.value))}
                    aria-label="Illustrative urgent cash requirement"
                    className="mirchi-slider mt-2 w-full"
                  />
                </div>
              </div>

              {/* Key metrics row */}
              <div className="mt-5 grid grid-cols-3 gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-4">
                <div>
                  <p className="text-[11px] text-[var(--muted)]">
                    {lang === "te" ? "పూర్తి అమ్మకం నికర" : "Sell-All Net"}
                  </p>
                  <p className="mt-1 text-base font-semibold tabular-nums text-[var(--ink)]">
                    {formatINR(liveDemo.sellAllTodayNetPaise)}
                  </p>
                </div>
                <div className="border-l border-[var(--border)] pl-3">
                  <p className="text-[11px] text-[var(--muted)]">
                    {lang === "te" ? "బ్రేక్-ఈవెన్ ధర" : "Break-Even /qtl"}
                  </p>
                  <p className="mt-1 text-base font-semibold tabular-nums text-[var(--mirchi)]">
                    {liveDemo.breakEven?.wholeRupeeBreakEvenPerQtlPaise
                      ? formatINR(liveDemo.breakEven.wholeRupeeBreakEvenPerQtlPaise)
                      : "All Sold"}
                  </p>
                </div>
                <div className="border-l border-[var(--border)] pl-3">
                  <p className="text-[11px] text-[var(--muted)]">
                    {lang === "te" ? "తక్షణ నికర నగదు" : "Immediate Cash"}
                  </p>
                  <p className="mt-1 text-base font-semibold tabular-nums text-[var(--leaf)]">
                    {liveDemo.smallestFeasibleEvaluation
                      ? formatINR(
                          liveDemo.smallestFeasibleEvaluation.buyerPaysNowPaise -
                            liveDemo.smallestFeasibleEvaluation.prepaidStoragePaise
                        )
                      : formatINR(liveDemo.sellAllTodayNetPaise)}
                  </p>
                </div>
              </div>

              {/* Compact SVG market curve */}
              <div className="mt-5 flex items-center justify-between gap-4 border-t border-[var(--border)] pt-4">
                <div>
                  <p className="text-[11px] font-medium text-[var(--muted)]">
                    Sample Guntur Benchmark Trajectory
                  </p>
                  <p className="text-xs text-[var(--ink)]">
                    Historical range guide only · Not a forecast
                  </p>
                </div>
                <svg
                  viewBox="0 0 180 42"
                  className="h-10 w-40 shrink-0"
                  aria-hidden="true"
                >
                  <polyline
                    fill="none"
                    stroke="var(--forest)"
                    strokeWidth="1.75"
                    points={COMPACT_MARKET_SERIES.map((d, i) => {
                      const x = 8 + i * 32;
                      const y = 36 - ((d.price - 12800) / 2200) * 28;
                      return `${x},${y.toFixed(1)}`;
                    }).join(" ")}
                  />
                  {COMPACT_MARKET_SERIES.map((d, i) => {
                    const x = 8 + i * 32;
                    const y = 36 - ((d.price - 12800) / 2200) * 28;
                    return (
                      <circle key={d.label} cx={x} cy={y} r="2.2" fill="var(--mirchi)" />
                    );
                  })}
                </svg>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Four Visually Distinct Editorial Sections */}
      <section id="narrative" className="mx-auto max-w-[1440px] divide-y divide-[var(--border)] px-4 sm:px-8">
        {/* 01 — Protect what you grow */}
        <div className="grid grid-cols-1 items-center gap-10 py-16 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--mirchi)]">
              01 — {lang === "te" ? "మీ పంటను కాపాడుకోండి" : "Protect what you grow"}
            </p>
            <h2 className="editorial-h2 mt-3 text-[var(--ink)]">
              {lang === "te"
                ? "కల్లం గార్డ్: వాతావరణం మరియు తేమ నిఘా."
                : "KallamGuard drying protection without guesswork."}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
              {lang === "te"
                ? "ప్రతిరోజూ ట్రే బరువు ఆధారంగా తేమ అంచనా వేయండి. వర్ష సూచన ఉన్నప్పుడు టార్పాలిన్ కప్పే సమయం ముందే తెలియజేస్తుంది."
                : "Track daily sample weights against hourly Guntur rain forecasts. We separate measured meter readings from wet-basis estimates and never certify food safety without a lab test."}
            </p>
            <Link href="/drying" className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--forest)] hover:underline">
              <span>{lang === "te" ? "డ్రయింగ్ మానిటర్ తెరవండి" : "Open Drying Monitor"}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-[14px] border border-[var(--border)] bg-[var(--bg-surface)] p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                <span className="text-xs font-medium text-[var(--muted)]">
                  DEMO TRAY PROGRESS · WET-BASIS MODEL
                </span>
                <StatusBadge
                  tone="warning"
                  label={`Est. ${dryingPreview.estimatedMoisturePct}% · Meter Check Advised`}
                />
              </div>
              <div className="mt-5 grid grid-cols-3 gap-4 text-center sm:grid-cols-6">
                {DEMO_DRYING_SERIES_FIXTURE.readings.slice(0, 6).map((r, i) => (
                  <div
                    key={r.readingId}
                    className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-canvas)] px-2 py-3"
                  >
                    <p className="text-[11px] text-[var(--muted)]">Day {i + 1}</p>
                    <p className="mt-1 text-sm font-semibold tabular-nums text-[var(--ink)]">
                      {r.netGrams}g
                    </p>
                  </div>
                ))}
              </div>
              <p className="mt-4 rounded-[8px] bg-[var(--warning-soft)] px-3.5 py-2.5 text-xs text-[var(--ink)]">
                <strong>Safety boundary:</strong> Unavailable weather forecast is always shown as uncertain — never green &ldquo;Safe&rdquo;.
              </p>
            </div>
          </div>
        </div>

        {/* 02 — Understand what it is worth */}
        <div id="market-intel" className="grid grid-cols-1 items-center gap-10 py-16 lg:grid-cols-12">
          <div className="order-2 lg:order-1 lg:col-span-7">
            <div className="rounded-[14px] border border-[var(--border)] bg-[var(--bg-surface)] p-6">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                <span className="text-xs font-medium text-[var(--muted)]">
                  GUNTUR BENCHMARK TERMINAL · ILLUSTRATIVE RANGE
                </span>
                <span className="text-xs font-semibold tabular-nums text-[var(--forest)]">
                  Modal ₹14,200 / qtl
                </span>
              </div>
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="border-l-2 border-[var(--mirchi)] pl-3">
                  <p className="text-xs text-[var(--muted)]">Teja (S17)</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">₹14,200</p>
                  <p className="text-[11px] text-[var(--muted)]">Common Stem · Fair Grade</p>
                </div>
                <div className="border-l-2 border-[var(--forest)] pl-3">
                  <p className="text-xs text-[var(--muted)]">Guntur 334 (Sannam)</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">₹12,600</p>
                  <p className="text-[11px] text-[var(--muted)]">Never blended silently</p>
                </div>
                <div className="border-l-2 border-[var(--sand)] pl-3">
                  <p className="text-xs text-[var(--muted)]">Commission & Handling</p>
                  <p className="mt-1 text-lg font-semibold tabular-nums">−₹415 / bag</p>
                  <p className="text-[11px] text-[var(--muted)]">Transparent net audit</p>
                </div>
              </div>
            </div>
          </div>

          <div className="order-1 lg:order-2 lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--mirchi)]">
              02 — {lang === "te" ? "నికర విలువను తెలుసుకోండి" : "Understand what it is worth"}
            </p>
            <h2 className="editorial-h2 mt-3 text-[var(--ink)]">
              {lang === "te"
                ? "అసలు ఖర్చులు తీసేసిన నికర మండి ధరలు."
                : "Verified mandi quotes without blended grade distortion."}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
              {lang === "te"
                ? "తేజ, 334, 341 రకాల ధరలను కమీషన్, హమాలీ, తరుగు కోతలతో పోల్చి చూడండి. లైవ్ డేటా అందుబాటులో లేకపోతే నిజాయితీగా తెలియజేస్తుంది."
                : "Inspect variety-specific AGMARKNET prices alongside your actual commission, weighing, and moisture cuts. Demonstration fixtures never masquerade as live market quotes."}
            </p>
            <Link href="/market" className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--forest)] hover:underline">
              <span>{lang === "te" ? "మార్కెట్ టెర్మినల్ చూడండి" : "Explore Market Prices"}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* 03 — Know when to sell */}
        <div className="grid grid-cols-1 items-center gap-10 py-16 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--mirchi)]">
              03 — {lang === "te" ? "ఎప్పుడు అమ్మాలో నిర్ణయించండి" : "Know when to sell"}
            </p>
            <h2 className="editorial-h2 mt-3 text-[var(--ink)]">
              {lang === "te"
                ? "అవసరమైన బస్తాలే అమ్మి, మిగతావి నిల్వ చేయండి."
                : "Cash-constrained partial sales solved cleanly in seconds."}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
              {lang === "te"
                ? "అప్పులు లేదా కూలీ చెల్లింపుల కోసం పంట మొత్తాన్ని తక్కువ ధరకు అమ్మాల్సిన అవసరం లేదు. ఎన్ని బస్తాలు అమ్మాలో కచ్చితంగా లెక్కించండి."
                : "HoldTheHeat finds the exact minimum bags to sell now to cover immediate dues and prepaid cold-storage fees, calculating the future break-even price for the remaining sacks."}
            </p>
            <Link href="/sell-or-store" className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--forest)] hover:underline">
              <span>{lang === "te" ? "సెల్ లేదా స్టోర్ ప్లానర్" : "Open Sell or Store"}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-[14px] border border-[var(--border)] bg-[var(--bg-surface)] p-6">
              <p className="text-xs font-medium uppercase tracking-[0.12em] text-[var(--muted)]">
                THREE-WAY SETTLEMENT COMPARISON
              </p>
              <div className="mt-4 divide-y divide-[var(--border)] text-sm">
                <div className="flex items-center justify-between py-3">
                  <span className="font-medium text-[var(--ink)]">1. Sell Everything Today (60 bags)</span>
                  <span className="font-semibold tabular-nums text-[var(--ink)]">
                    {formatINR(liveDemo.sellAllTodayNetPaise)} cash today
                  </span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="font-medium text-[var(--mirchi)]">
                    2. Partial Sale ({sellNowBags} sell · {storeBags} store)
                  </span>
                  <span className="font-semibold tabular-nums text-[var(--leaf)]">
                    Meets cash dues + retains {storeBags} bags
                  </span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="font-medium text-[var(--ink)]">3. Store Everything (60 bags)</span>
                  <span className="text-xs font-medium text-[var(--muted)]">
                    Feasible only with working capital or e-NWR credit
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 04 — Build trust in every bag */}
        <div className="grid grid-cols-1 items-center gap-10 py-16 lg:grid-cols-12">
          <div className="order-2 lg:order-1 lg:col-span-7">
            <div className="rounded-[14px] border border-[var(--sand)] bg-[#F7F3EA] p-6 text-[#1C211D] dark:border-[var(--border)] dark:bg-[var(--bg-surface)] dark:text-[var(--ink)]">
              <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--mirchi)]">
                    MIRCHIPASSPORT · TRACEABILITY RECORD
                  </p>
                  <h3 className="mt-1 font-serif-display text-2xl">
                    Guntur Teja Lot #01
                  </h3>
                </div>
                <QrCode className="h-10 w-10 shrink-0 text-[var(--forest)]" strokeWidth={1.5} />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                <div>
                  <p className="text-[var(--muted)]">Quantity</p>
                  <p className="mt-0.5 font-semibold tabular-nums">60 bags · 24 qtl</p>
                </div>
                <div>
                  <p className="text-[var(--muted)]">Meter Moisture</p>
                  <p className="mt-0.5 font-semibold tabular-nums">12.1% verified</p>
                </div>
                <div>
                  <p className="text-[var(--muted)]">Lab Aflatoxin</p>
                  <p className="mt-0.5 font-semibold">Not attached</p>
                </div>
                <div>
                  <p className="text-[var(--muted)]">Farmer Debts</p>
                  <p className="mt-0.5 font-semibold text-[var(--leaf)]">Strictly Redacted</p>
                </div>
              </div>
            </div>
          </div>

          <div className="order-1 lg:order-2 lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--mirchi)]">
              04 — {lang === "te" ? "ప్రతి బస్తాకు నమ్మకం" : "Build trust in every bag"}
            </p>
            <h2 className="editorial-h2 mt-3 text-[var(--ink)]">
              {lang === "te"
                ? "కొనుగోలుదారుల కోసం సురక్షిత డిజిటల్ పాస్‌పోర్ట్."
                : "Buyer traceability without exposing farmer debts."}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[var(--muted)] sm:text-base">
              {lang === "te"
                ? "పంట ఆరబెట్టిన రోజులు మరియు తేమ కొలతలను QR కోడ్ ద్వారా పంచుకోండి. మీ అప్పులు, లోన్లు, ఫోన్ నంబర్ ఎప్పుడూ రహస్యంగా ఉంటాయి."
                : "Share a revocable QR record of variety, drying chronology, and moisture measurements while keeping private loans, bank details, and selling floors completely invisible."}
            </p>
            <Link href="/passports" className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--forest)] hover:underline">
              <span>{lang === "te" ? "పాస్‌పోర్ట్ సృష్టించండి" : "Manage Lot Passports"}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Continuous How It Works Journey */}
      <section
        id="how-it-works"
        className="border-y border-[var(--border)] bg-[var(--bg-subtle)] py-16"
      >
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--mirchi)]">
              {lang === "te" ? "పంట నుండి మార్కెట్ వరకు" : "END-TO-END WORKFLOW"}
            </p>
            <h2 className="editorial-h2 mt-2 text-[var(--ink)]">
              {lang === "te"
                ? "ఆరు స్పష్టమైన దశల్లో పూర్తి పంట నిర్వహణ"
                : "From drying yard to buyer settlement"}
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-6">
            {journeySteps.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="relative flex flex-col border-l border-[var(--border)] pl-4 md:border-l-0 md:border-t md:pl-0 md:pt-5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--mirchi)]">
                    <span className="tabular-nums">0{idx + 1}</span>
                    <Icon className="h-4 w-4 text-[var(--forest)]" strokeWidth={1.75} />
                  </div>
                  <h3 className="mt-2.5 text-base font-semibold text-[var(--ink)]">
                    {item.step}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Research & Transparency */}
      <section id="transparency" className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--mirchi)]">
              {lang === "te" ? "శాస్త్రీయ మరియు ఆర్థిక పారదర్శకత" : "RESEARCH & TRANSPARENCY"}
            </p>
            <h2 className="editorial-h2 mt-2 text-[var(--ink)]">
              {lang === "te"
                ? "ఊహలు కాదు. ధృవీకరించిన లెక్కలు మాత్రమే."
                : "Honest data boundaries built for real financial stakes."}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[var(--muted)]">
              {lang === "te"
                ? "మీర్చిఐక్యూ నకిలీ ధరలు లేదా గ్యారెంటీ లాభాలను చూపదు. అసలు ప్రభుత్వ డేటా వనరులు అందుబాటులో లేకపోతే స్పష్టంగా తెలియజేస్తుంది."
                : "MirchiIQ never invents testimonials, guarantees future profits, or treats synthetic benchmarks as live AGMARKNET quotations."}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-7">
            <div className="border-t border-[var(--border)] pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                <CheckCircle2 className="h-4 w-4 text-[var(--leaf)]" />
                <span>Market & Weather Sources</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                Integrates official AGMARKNET / data.gov.in endpoints and Open-Meteo hourly forecasts over allowlisted HTTPS with provenance labels and freshness stamps.
              </p>
            </div>
            <div className="border-t border-[var(--border)] pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                <Scale className="h-4 w-4 text-[var(--forest)]" />
                <span>Deterministic Paise Engine</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                Browser Web Workers compute live previews while the server independently re-calculates every saved decision in integer paise with signed integrity hashes.
              </p>
            </div>
            <div className="border-t border-[var(--border)] pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                <CloudRain className="h-4 w-4 text-[var(--warning)]" />
                <span>Historical Limitations</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                When historical seasonal samples are below statistical thresholds, scenario charts yield cleanly to deterministic break-even arithmetic.
              </p>
            </div>
            <div className="border-t border-[var(--border)] pt-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                <ShieldCheck className="h-4 w-4 text-[var(--mirchi)]" />
                <span>DPDP Farmer Privacy</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                Tenant-isolated PostgreSQL Row-Level Security, zero Aadhaar/bank-password storage, and explicit consent before any operator sees debt obligations.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Deep Forest Green Final CTA */}
      <section className="bg-[#243D30] text-[#FAF8F3]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-6 px-4 py-16 sm:px-8 lg:flex-row lg:items-center">
          <div>
            <h2 className="editorial-h2 font-normal text-[#FAF8F3]">
              {lang === "te"
                ? "మీ తదుపరి పంటతోనే మెరుగైన నిర్ణయాలు మొదలవుతాయి."
                : "Better decisions begin with your next harvest."}
            </h2>
            <p className="mt-2 text-sm text-[#DCE5D9]">
              Every bag matters · Telugu & English · Built for Guntur growers and FPOs.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/sell-or-store">
              <Button
                variant="accent"
                size="lg"
                className="bg-[#FAF8F3] text-[#1C211D] hover:bg-[#F2EFE7]"
              >
                <span>{lang === "te" ? "ప్రణాళిక ప్రారంభించండి" : "Start Planning"}</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button
                variant="secondary"
                size="lg"
                className="border-[#DCE5D9]/40 bg-transparent text-[#FAF8F3] hover:bg-white/10"
              >
                <span>{lang === "te" ? "డాష్‌బోర్డ్ చూడండి" : "Open Workspace"}</span>
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Concise Structured Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--bg-canvas)] py-10 text-xs text-[var(--muted)]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-8">
          <div className="space-y-1">
            <BrandLogo />
            <p className="pt-1">
              Every bag matters · Post-harvest decision intelligence for Guntur, Andhra Pradesh.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-[var(--ink)]">
            <Link href="/privacy" className="hover:underline">
              Privacy (DPDP)
            </Link>
            <Link href="/security" className="hover:underline">
              Security Center
            </Link>
            <Link href="/help" className="hover:underline">
              Help & FAQ
            </Link>
            <a
              href="https://github.com/bhargavv2/mirchiiq"
              target="_blank"
              rel="noreferrer"
              className="hover:underline"
            >
              GitHub Repository
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
