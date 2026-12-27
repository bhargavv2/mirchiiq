"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Share2,
  Volume2,
  VolumeX
} from "lucide-react";
import {
  calculateHoldTheHeat,
  computeCombinedNetProceedsAtFutureQuote,
  detectTenfoldUnitJump,
  evaluateBagSplit,
  evaluateDatedCreditTimeline,
  formatINR,
  HoldTheHeatInput,
  HoldTheHeatResult,
  normalizeQuoteToPerQtlPaise,
  perQtlPaiseToPerKgPaise,
  QuoteUnit,
  rupeesToPaise,
  SIXTY_BAG_TEJA_FIXTURE,
  solveBreakEvenPrice,
  StorageBillingMode
} from "@/domain";
import type { WorkerCalculationResponse } from "@/workers/calculation.worker";
import { useApp } from "./AppContext";
import { COPY } from "@/lib/i18n";
import { isSpeechAvailable, speakText, stopSpeaking } from "@/lib/speech";
import {
  AlertBanner,
  Button,
  Card,
  CurrencyInput,
  FieldInput,
  MetricCard,
  PageHeader,
  QuantitySelector,
  StatusBadge
} from "./ui";

interface HoldTheHeatWorkbenchProps {
  isDemoMode?: boolean;
}

interface FormState {
  bags: number;
  netKgPerBag: number;
  variety: string;
  cropStatus: "new_crop" | "stored_stock";
  stalkStatus: "with_stalk" | "without_stalk";
  grade: string;
  quoteUnit: QuoteUnit;
  enteredQuoteRupees: number;
  commissionPct: number;
  handlingRupeesPerBag: number;
  saleDate: string;
  settlementDate: string;
  settlementUncertain: boolean;
  cashDueRupees: number;
  dueDate: string;
  availableCashRupees: number;
  storageRateRupeesPerBag: number;
  billingMode: StorageBillingMode;
  futureWeightLossPct: number;
  additionalCarryingRupeesPerBag: number;
  creditEnabled: boolean;
  creditStatus: "none" | "in_progress" | "approved" | "disbursed";
  creditAdvanceRupees: number;
  creditDisbursementDate: string;
  creditRepaymentDate: string;
}

function getDemoFormState(): FormState {
  return {
    bags: 60,
    netKgPerBag: 40,
    variety: "Teja",
    cropStatus: "new_crop",
    stalkStatus: "with_stalk",
    grade: "UNSPECIFIED",
    quoteUnit: "per_qtl",
    enteredQuoteRupees: 14000,
    commissionPct: 2,
    handlingRupeesPerBag: 50,
    saleDate: "2026-12-28",
    settlementDate: "2026-12-30",
    settlementUncertain: false,
    cashDueRupees: 120000,
    dueDate: "2027-01-02",
    availableCashRupees: 0,
    storageRateRupeesPerBag: 130,
    billingMode: "upfront_per_retained_bag",
    futureWeightLossPct: 3,
    additionalCarryingRupeesPerBag: 0,
    creditEnabled: false,
    creditStatus: "none",
    creditAdvanceRupees: 40000,
    creditDisbursementDate: "2027-01-04",
    creditRepaymentDate: "2027-05-01"
  };
}

function getDefaultFormState(): FormState {
  return {
    ...getDemoFormState(),
    bags: 40,
    enteredQuoteRupees: 13500,
    cashDueRupees: 80000
  };
}

export function HoldTheHeatWorkbench({
  isDemoMode = false
}: HoldTheHeatWorkbenchProps) {
  const { lang } = useApp();
  const c = COPY[lang];

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(isDemoMode ? 5 : 1);
  const [form, setForm] = useState<FormState>(() =>
    isDemoMode ? getDemoFormState() : getDefaultFormState()
  );
  const [previousQuoteRupees, setPreviousQuoteRupees] = useState<number | null>(
    isDemoMode ? 14000 : 13500
  );
  const [tenfoldConfirmed, setTenfoldConfirmed] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [sliderSelection, setSliderSelection] = useState<{
    digest: string;
    bags: number;
  } | null>(null);
  const [asyncWorkerResult, setAsyncWorkerResult] =
    useState<HoldTheHeatResult | null>(null);
  const [calcDurationMs, setCalcDurationMs] = useState<number | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [audioFallbackNote, setAudioFallbackNote] = useState<string | null>(null);
  const [showSharePreview, setShowSharePreview] = useState(false);

  const workerRef = useRef<Worker | null>(null);
  const latestReqId = useRef<number>(0);

  const domainInput: HoldTheHeatInput = useMemo(() => {
    const enteredPaise = rupeesToPaise(Math.max(1, form.enteredQuoteRupees || 1));
    const perQtlPaise = normalizeQuoteToPerQtlPaise(enteredPaise, form.quoteUnit);
    return {
      lot: {
        lotId: isDemoMode ? SIXTY_BAG_TEJA_FIXTURE.lot.lotId : "guest-memory-lot",
        alias: isDemoMode ? SIXTY_BAG_TEJA_FIXTURE.lot.alias : "Private Harvest Lot",
        variety: form.variety || "Teja",
        cropYear: 2026,
        cropStatus: form.cropStatus,
        grade: form.grade || "UNSPECIFIED",
        stalkStatus: form.stalkStatus,
        bagCount: Math.max(1, Math.round(form.bags || 1)),
        netGramsPerBag: Math.max(1000, Math.round((form.netKgPerBag || 40) * 1000))
      },
      offer: {
        quoteUnit: form.quoteUnit,
        enteredQuotePaise: enteredPaise,
        pricePerQtlPaise: perQtlPaise,
        saleDate: form.saleDate,
        settlementDate: form.settlementUncertain ? null : form.settlementDate,
        settlementUncertain: form.settlementUncertain,
        commissionBps: Math.round((form.commissionPct || 0) * 100),
        handlingPaisePerBag: rupeesToPaise(Math.max(0, form.handlingRupeesPerBag || 0)),
        fixedSaleChargesPaise: 0
      },
      tariff: {
        tariffId: "session-tariff",
        facilityName: isDemoMode
          ? SIXTY_BAG_TEJA_FIXTURE.tariff.facilityName
          : "User Entered Cold Store Terms",
        billingMode: form.billingMode,
        ratePaisePerBag: rupeesToPaise(Math.max(0, form.storageRateRupeesPerBag || 0)),
        additionalCarryingPaisePerBag: rupeesToPaise(
          Math.max(0, form.additionalCarryingRupeesPerBag || 0)
        ),
        weightBandMinGrams: 35000,
        weightBandMaxGrams: 50000,
        billingPeriodDays: 180,
        includedServices: ["User-verified facility charges"],
        effectiveFrom: form.saleDate,
        effectiveUntil: null,
        source: isDemoMode ? "Synthetic demo fixture" : "Grower session entry"
      },
      obligations: [
        {
          obligationId: "primary-due",
          label: "Cash deadline",
          amountDuePaise: rupeesToPaise(Math.max(0, form.cashDueRupees || 0)),
          dueDate: form.dueDate
        }
      ],
      availableCashPaise: rupeesToPaise(Math.max(0, form.availableCashRupees || 0)),
      futureWeightLossBps: Math.round((form.futureWeightLossPct || 0) * 100),
      credit: {
        enabled: form.creditEnabled,
        status: form.creditStatus,
        lenderName: "Warehouse Credit (Conditional)",
        approvedNetAdvancePaise: rupeesToPaise(Math.max(0, form.creditAdvanceRupees || 0)),
        disbursementDate: form.creditDisbursementDate || null,
        repaymentDate: form.creditRepaymentDate || null,
        annualInterestBps: 975,
        processingFeePaise: 0,
        marginBps: 2500,
        maxPledgeableBags: Math.max(0, Math.round(form.bags || 1) - 1),
        isEligibleWarehouseReceipt: false,
        lenderReleaseRequired: true,
        freshValuationRequired: true
      }
    };
  }, [form, isDemoMode]);

  const syncResult = useMemo(() => calculateHoldTheHeat(domainInput), [domainInput]);
  const workerResult =
    asyncWorkerResult && asyncWorkerResult.inputDigest === syncResult.inputDigest
      ? asyncWorkerResult
      : syncResult;

  useEffect(() => {
    if (typeof Worker !== "undefined") {
      try {
        if (!workerRef.current) {
          workerRef.current = new Worker(
            new URL("../workers/calculation.worker.ts", import.meta.url)
          );
        }
        const reqId = latestReqId.current + 1;
        latestReqId.current = reqId;
        const t0 = performance.now();

        workerRef.current.onmessage = (e: MessageEvent<WorkerCalculationResponse>) => {
          if (e.data.requestId !== latestReqId.current) return;
          setAsyncWorkerResult(e.data.holdTheHeat);
          setCalcDurationMs(Number((performance.now() - t0).toFixed(1)));
        };

        workerRef.current.postMessage({
          requestId: reqId,
          input: domainInput,
          seasons: [],
          marketCriteria: {
            market: "Guntur",
            commodity: "Red Chilli (Dry)",
            variety: domainInput.lot.variety,
            grade: domainInput.lot.grade
          },
          seed: 20261228,
          maxDeadlineMissRate: 0,
          gapPreservationMode: "constant_ratio"
        });
      } catch {
        // Sync fallback active
      }
    }
  }, [domainInput]);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      stopSpeaking();
    };
  }, []);

  const sliderBags =
    sliderSelection && sliderSelection.digest === workerResult.inputDigest
      ? sliderSelection.bags
      : workerResult.smallestFeasibleBags ?? workerResult.totalBags;

  const tenfoldCheck = useMemo(
    () =>
      detectTenfoldUnitJump(
        previousQuoteRupees,
        form.enteredQuoteRupees,
        form.quoteUnit
      ),
    [previousQuoteRupees, form.enteredQuoteRupees, form.quoteUnit]
  );

  const selectedEvaluation = useMemo(
    () => evaluateBagSplit(domainInput, sliderBags),
    [domainInput, sliderBags]
  );

  const selectedBreakEven = useMemo(
    () => solveBreakEvenPrice(domainInput, sliderBags),
    [domainInput, sliderBags]
  );

  // 3 Strategy Comparisons (Section 6)
  const storeAllEval = useMemo(() => evaluateBagSplit(domainInput, 0), [domainInput]);
  const sellAllEval = useMemo(
    () => evaluateBagSplit(domainInput, workerResult.totalBags),
    [domainInput, workerResult.totalBags]
  );

  const creditTimeline = useMemo(() => {
    if (!form.creditEnabled) return null;
    return evaluateDatedCreditTimeline({
      openingCashPaise: domainInput.availableCashPaise,
      settledSales: [
        {
          date: domainInput.offer.settlementDate ?? domainInput.offer.saleDate,
          netProceedsPaise: selectedEvaluation.buyerPaysNowPaise,
          label: `Buyer payment (${selectedEvaluation.soldNowBags} bags)`
        }
      ],
      prepaidChargesPaise:
        selectedEvaluation.prepaidStoragePaise > 0
          ? {
              date: domainInput.offer.saleDate,
              amountPaise: selectedEvaluation.prepaidStoragePaise,
              label: "Upfront storage rent"
            }
          : null,
      obligations: domainInput.obligations,
      credit: domainInput.credit ?? null
    });
  }, [form.creditEnabled, domainInput, selectedEvaluation]);

  const bothUnitsDisplay = useMemo(() => {
    const perQtl = domainInput.offer.pricePerQtlPaise;
    const perKg = perQtlPaiseToPerKgPaise(perQtl);
    return {
      perQtlStr: formatINR(perQtl),
      perKgStr: `₹${(perKg / 100).toFixed(2)}`
    };
  }, [domainInput.offer.pricePerQtlPaise]);

  const spokenSummaryText = useMemo(() => {
    const amountStr = formatINR(selectedEvaluation.buyerPaysNowPaise);
    const dueStr = formatINR(selectedEvaluation.totalDueByDeadlinePaise);
    const mainLine = c.summaryTemplate(selectedEvaluation.soldNowBags, amountStr);
    const dueLine = `${c.dueLineTemplate(dueStr, form.dueDate)}.`;
    const beStr = selectedBreakEven
      ? lang === "te"
        ? `మిగిలిన ${selectedBreakEven.retainedBags} బస్తాలకు నిల్వ ఖర్చుల తర్వాత కనీస ధర క్వింటాలుకు ${formatINR(
            selectedBreakEven.wholeRupeeBreakEvenPerQtlPaise
          )} రావాలి.`
        : `Remaining ${selectedBreakEven.retainedBags} bags must earn at least ${formatINR(
            selectedBreakEven.wholeRupeeBreakEvenPerQtlPaise
          )}/qtl after storage costs.`
      : "";
    return `${mainLine} ${dueLine} ${beStr}`.trim();
  }, [c, form.dueDate, lang, selectedBreakEven, selectedEvaluation]);

  // Deterministic scenario chart points (₹11,000 to ₹19,000)
  const chartQuotes = [11000, 12000, 13000, 14000, 15000, 16000, 17000, 18000, 19000];
  const chartPoints = useMemo(
    () =>
      chartQuotes.map((q) => ({
        q,
        totalPaise: computeCombinedNetProceedsAtFutureQuote(
          domainInput,
          sliderBags,
          rupeesToPaise(q)
        )
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [domainInput, sliderBags]
  );

  function handleSpeak() {
    setAudioFallbackNote(null);
    if (!isSpeechAvailable()) {
      setAudioFallbackNote(
        lang === "te"
          ? "ఈ పరికరంలో వాయిస్ ఆడియో అందుబాటులో లేదు — క్రింది టెక్స్ట్ చూడండి."
          : "Speech audio is disabled or unavailable — showing readable summary below."
      );
      return;
    }
    speakText({
      text: spokenSummaryText,
      lang,
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onUnsupported: () => {
        setSpeaking(false);
        setAudioFallbackNote(
          lang === "te"
            ? "వాయిస్ ఆడియో ప్రారంభం కాలేదు — క్రింది సారాంశం చూడండి."
            : "Audio playback unavailable — read the summary text below."
        );
      }
    });
  }

  function handleReset() {
    stopSpeaking();
    setForm(getDefaultFormState());
    setPreviousQuoteRupees(13500);
    setTenfoldConfirmed(false);
    setSliderSelection(null);
    setShowSharePreview(false);
    setStep(1);
  }

  const stepsList = [
    {
      id: 1 as const,
      title: lang === "te" ? "1. లాట్" : "1. Chilli Lot"
    },
    {
      id: 2 as const,
      title: lang === "te" ? "2. ఆఫర్" : "2. Buyer Offer"
    },
    {
      id: 3 as const,
      title: lang === "te" ? "3. గడువు" : "3. Cash Due"
    },
    {
      id: 4 as const,
      title: lang === "te" ? "4. నిల్వ" : "4. Storage"
    },
    {
      id: 5 as const,
      title: lang === "te" ? "5. వ్యూహాలు" : "5. Strategies"
    }
  ];

  // SVG chart dimensions
  const svgW = 560;
  const svgH = 190;
  const minProceeds = Math.min(
    workerResult.sellAllTodayNetPaise,
    ...chartPoints.map((p) => p.totalPaise)
  );
  const maxProceeds = Math.max(
    workerResult.sellAllTodayNetPaise,
    ...chartPoints.map((p) => p.totalPaise)
  );
  const span = Math.max(100_000, maxProceeds - minProceeds);
  const toChartXY = (idx: number, val: number) => {
    const x = 50 + (idx / (chartPoints.length - 1)) * (svgW - 70);
    const y = svgH - 30 - ((val - minProceeds) / span) * (svgH - 50);
    return { x, y };
  };
  const polyPoints = chartPoints
    .map((p, i) => {
      const { x, y } = toChartXY(i, p.totalPaise);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const sellAllY = toChartXY(0, workerResult.sellAllTodayNetPaise).y;

  return (
    <div className="space-y-6">
      <PageHeader
        title={lang === "te" ? "అమ్మాలా లేదా నిల్వ చేయాలా" : "Sell or Store"}
        subtitle={
          lang === "te"
            ? "మీ నగదు గడువుల ప్రకారం కనీస అమ్మకం & భవిష్యత్ బ్రేక్-ఈవెన్ ధర (HoldTheHeat Engine)"
            : "Deadline-aware bag allocation and break-even analysis without market guesswork."
        }
        action={
          <div className="flex flex-wrap gap-2">
            {!isDemoMode && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setForm(getDemoFormState());
                  setPreviousQuoteRupees(14000);
                  setSliderSelection(null);
                  setStep(5);
                }}
              >
                {lang === "te" ? "60-బస్తాల డెమో లోడ్ చేయి" : "Load 60-Bag Example"}
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={handleReset}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{c.clearSessionBtn}</span>
            </Button>
          </div>
        }
      />

      {isDemoMode && (
        <AlertBanner tone="warning" title={lang === "te" ? "డెమో ఫిక్చర్" : "Demo Fixture"}>
          {c.demoBanner}
        </AlertBanner>
      )}

      {/* 5-Step Guided Stepper */}
      <div
        role="tablist"
        aria-label="Sell or store workflow"
        className="grid grid-cols-2 gap-2 sm:grid-cols-5"
      >
        {stepsList.map((s) => (
          <button
            key={s.id}
            role="tab"
            type="button"
            aria-selected={step === s.id}
            onClick={() => setStep(s.id)}
            className={`focus-ring min-h-[44px] rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
              step === s.id
                ? "border-[var(--forest)] bg-[var(--forest)] text-white"
                : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            {s.title}
          </button>
        ))}
      </div>

      {/* STEP 1: Select Chilli Lot */}
      {step === 1 && (
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[var(--ink)]">{c.step1Prompt}</h2>
          <p className="mt-1 text-xs text-[var(--muted)]">{c.privateNotice}</p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <QuantitySelector
              label={c.bagsLabel}
              value={form.bags}
              min={1}
              max={2000}
              onChange={(bags) => setForm((p) => ({ ...p, bags }))}
            />
            <FieldInput
              label={c.netKgPerBagLabel}
              type="number"
              min={10}
              max={100}
              step={0.5}
              value={form.netKgPerBag}
              onChange={(e) =>
                setForm((p) => ({ ...p, netKgPerBag: Number(e.target.value) }))
              }
            />
            <label className="block text-sm">
              <span className="font-medium text-[var(--ink)]">{c.varietyLabel}</span>
              <select
                value={form.variety}
                onChange={(e) => setForm((p) => ({ ...p, variety: e.target.value }))}
                className="focus-ring mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink)]"
              >
                <option value="Teja">Teja (S17)</option>
                <option value="Guntur-334">Guntur-334 / Sannam</option>
                <option value="341">341 (US 341)</option>
                <option value="Byadgi">Byadgi</option>
                <option value="Other">Other</option>
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="font-medium text-[var(--ink)]">{c.cropStatusLabel}</span>
                <select
                  value={form.cropStatus}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      cropStatus: e.target.value as "new_crop" | "stored_stock"
                    }))
                  }
                  className="focus-ring mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2 text-sm text-[var(--ink)]"
                >
                  <option value="new_crop">{lang === "te" ? "కొత్త పంట" : "New crop"}</option>
                  <option value="stored_stock">{lang === "te" ? "నిల్వ సరుకు" : "Stored stock"}</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className="font-medium text-[var(--ink)]">{c.stalkStatusLabel}</span>
                <select
                  value={form.stalkStatus}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      stalkStatus: e.target.value as "with_stalk" | "without_stalk"
                    }))
                  }
                  className="focus-ring mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2 text-sm text-[var(--ink)]"
                >
                  <option value="with_stalk">{lang === "te" ? "తొడిమతో" : "With stalk"}</option>
                  <option value="without_stalk">{lang === "te" ? "తొడిమ లేకుండా" : "Stemless"}</option>
                </select>
              </label>
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <Button onClick={() => setStep(2)}>{c.nextBtn} →</Button>
          </div>
        </Card>
      )}

      {/* STEP 2: Enter Current Buyer Offer */}
      {step === 2 && (
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[var(--ink)]">
            {lang === "te" ? "కొనుగోలుదారు ప్రస్తుత ధర & ఛార్జీలు" : "Current Buyer Offer & Deductions"}
          </h2>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-[var(--ink)]">{c.quoteUnitLabel}</span>
              <select
                value={form.quoteUnit}
                onChange={(e) =>
                  setForm((p) => ({ ...p, quoteUnit: e.target.value as QuoteUnit }))
                }
                className="focus-ring mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink)]"
              >
                <option value="per_qtl">
                  {lang === "te" ? "క్వింటాలుకు (100 కిలోలు)" : "Per Quintal (100 kg)"}
                </option>
                <option value="per_kg">
                  {lang === "te" ? "కిలోకు (1 కిలో)" : "Per Kilogram (1 kg)"}
                </option>
              </select>
            </label>

            <CurrencyInput
              label={c.quoteValueLabel}
              value={form.enteredQuoteRupees}
              onChangeValue={(v) => {
                setTenfoldConfirmed(false);
                setForm((p) => ({ ...p, enteredQuoteRupees: v }));
              }}
            />

            <FieldInput
              label={c.commissionLabel}
              type="number"
              min={0}
              max={20}
              step={0.1}
              value={form.commissionPct}
              onChange={(e) =>
                setForm((p) => ({ ...p, commissionPct: Number(e.target.value) }))
              }
            />

            <CurrencyInput
              label={c.handlingLabel}
              value={form.handlingRupeesPerBag}
              onChangeValue={(v) =>
                setForm((p) => ({ ...p, handlingRupeesPerBag: v }))
              }
            />
          </div>

          <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-sm">
            <div className="text-xs font-medium text-[var(--muted)]">
              {lang === "te" ? "రెండు యూనిట్లలో ధర నిర్ధారణ:" : "Unit equivalence confirmation:"}
            </div>
            <div className="mt-1 flex flex-wrap gap-4 font-semibold text-[var(--ink)]">
              <span>{bothUnitsDisplay.perQtlStr} / quintal</span>
              <span>{bothUnitsDisplay.perKgStr} / kg</span>
              <span>
                Net weight: {((form.bags * form.netKgPerBag) / 100).toFixed(2)} qtl
              </span>
            </div>
          </div>

          {tenfoldCheck.flagged && !tenfoldConfirmed && (
            <div className="mt-4">
              <AlertBanner
                tone="error"
                title={lang === "te" ? "యూనిట్ మార్పు గమనిక" : "Confirm 10x unit change"}
              >
                <p>{lang === "te" ? tenfoldCheck.messageTe : tenfoldCheck.messageEn}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      setTenfoldConfirmed(true);
                      setPreviousQuoteRupees(form.enteredQuoteRupees);
                    }}
                  >
                    {lang === "te" ? "అవును, సరైనదే" : "Confirm quote"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        quoteUnit: p.quoteUnit === "per_kg" ? "per_qtl" : "per_kg"
                      }))
                    }
                  >
                    {lang === "te" ? "యూనిట్ మార్చు" : "Switch unit (kg/qtl)"}
                  </Button>
                </div>
              </AlertBanner>
            </div>
          )}

          <div className="mt-6 flex justify-between">
            <Button variant="outline" onClick={() => setStep(1)}>
              ← {c.backBtn}
            </Button>
            <Button
              disabled={tenfoldCheck.flagged && !tenfoldConfirmed}
              onClick={() => {
                setPreviousQuoteRupees(form.enteredQuoteRupees);
                setStep(3);
              }}
            >
              {c.nextBtn} →
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 3: Cash Requirements & Deadlines */}
      {step === 3 && (
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[var(--ink)]">{c.step2Prompt}</h2>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CurrencyInput
              label={c.cashDueLabel}
              value={form.cashDueRupees}
              onChangeValue={(v) => setForm((p) => ({ ...p, cashDueRupees: v }))}
            />
            <FieldInput
              label={c.dueDateLabel}
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
            />
            <CurrencyInput
              label={c.availableCashLabel}
              value={form.availableCashRupees}
              onChangeValue={(v) =>
                setForm((p) => ({ ...p, availableCashRupees: v }))
              }
            />
            <div className="space-y-2">
              <FieldInput
                label={c.settlementDateLabel}
                type="date"
                disabled={form.settlementUncertain}
                value={form.settlementDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, settlementDate: e.target.value }))
                }
              />
              <label className="inline-flex items-center gap-2 text-xs text-[var(--muted)]">
                <input
                  type="checkbox"
                  checked={form.settlementUncertain}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, settlementUncertain: e.target.checked }))
                  }
                />
                <span>
                  {lang === "te"
                    ? "కొనుగోలుదారు చెల్లింపు తేదీ ఖచ్చితంగా తెలియదు"
                    : "Buyer payment date is missing or uncertain"}
                </span>
              </label>
            </div>
          </div>

          <div className="mt-6 flex justify-between">
            <Button variant="outline" onClick={() => setStep(2)}>
              ← {c.backBtn}
            </Button>
            <Button onClick={() => setStep(4)}>{c.nextBtn} →</Button>
          </div>
        </Card>
      )}

      {/* STEP 4: Storage Charges & Expected Losses (+ Progressive Disclosure Advanced Settings) */}
      {step === 4 && (
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[var(--ink)]">
            {lang === "te"
              ? "కోల్డ్ స్టోరేజ్ అద్దె & నిల్వ నష్టం అంచనా"
              : "Storage Charges & Expected Losses"}
          </h2>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CurrencyInput
              label={c.storageRateLabel}
              value={form.storageRateRupeesPerBag}
              onChangeValue={(v) =>
                setForm((p) => ({ ...p, storageRateRupeesPerBag: v }))
              }
            />
            <label className="block text-sm">
              <span className="font-medium text-[var(--ink)]">{c.billingModeLabel}</span>
              <select
                value={form.billingMode}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    billingMode: e.target.value as StorageBillingMode
                  }))
                }
                className="focus-ring mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink)]"
              >
                <option value="upfront_per_retained_bag">
                  {lang === "te"
                    ? "ఈరోజే ముందుగా కట్టాలి (Upfront)"
                    : "Paid upfront today (reduces cash now)"}
                </option>
                <option value="at_withdrawal_per_retained_bag">
                  {lang === "te"
                    ? "సరుకు తీసేటప్పుడు కట్టాలి (At withdrawal)"
                    : "Payable at withdrawal"}
                </option>
              </select>
            </label>
            <FieldInput
              label={c.shrinkageLabel}
              type="number"
              min={0}
              max={25}
              step={0.5}
              value={form.futureWeightLossPct}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  futureWeightLossPct: Number(e.target.value)
                }))
              }
              hint={
                lang === "te"
                  ? "సార్వత్రిక తగ్గుదల శాతం ఉండదు — మీ స్టోరేజ్ అనుభవం ప్రకారం మార్చుకోండి."
                  : "No universal shrinkage rate exists; adjust based on your facility."
              }
            />
          </div>

          {/* Progressive disclosure for Warehouse Credit & Additional Carrying */}
          <div className="mt-5 border-t border-[var(--border)] pt-4">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="focus-ring inline-flex items-center gap-2 text-xs font-semibold text-[var(--forest)]"
            >
              {showAdvanced ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
              <span>
                {lang === "te"
                  ? "అదనపు ఫైనాన్సింగ్ & ఖర్చుల సెట్టింగ్‌లు (Warehouse Credit)"
                  : "Advanced Warehouse Financing & Carrying Settings"}
              </span>
            </button>

            {showAdvanced && (
              <div className="mt-4 space-y-4 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-4">
                <CurrencyInput
                  label="Additional Carrying / Interest per Retained Bag (₹)"
                  value={form.additionalCarryingRupeesPerBag}
                  onChangeValue={(v) =>
                    setForm((p) => ({ ...p, additionalCarryingRupeesPerBag: v }))
                  }
                />

                <label className="flex items-center gap-2 text-sm font-medium text-[var(--ink)]">
                  <input
                    type="checkbox"
                    checked={form.creditEnabled}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        creditEnabled: e.target.checked,
                        creditStatus: e.target.checked ? "approved" : "none"
                      }))
                    }
                  />
                  <span>
                    Include conditional Warehouse Receipt Credit scenario (Default OFF)
                  </span>
                </label>

                {form.creditEnabled && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <label className="block text-xs font-medium">
                      <span>Application Status</span>
                      <select
                        value={form.creditStatus}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            creditStatus: e.target.value as FormState["creditStatus"]
                          }))
                        }
                        className="mt-1 min-h-[40px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2 text-sm"
                      >
                        <option value="in_progress">In progress (₹0 confirmed)</option>
                        <option value="approved">Approved with dated disbursement</option>
                        <option value="disbursed">Already disbursed</option>
                      </select>
                    </label>
                    <CurrencyInput
                      label="Approved Net Advance (₹)"
                      value={form.creditAdvanceRupees}
                      onChangeValue={(v) =>
                        setForm((p) => ({ ...p, creditAdvanceRupees: v }))
                      }
                    />
                    <FieldInput
                      label="Actual Disbursement Date"
                      type="date"
                      value={form.creditDisbursementDate}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          creditDisbursementDate: e.target.value
                        }))
                      }
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mt-6 flex justify-between">
            <Button variant="outline" onClick={() => setStep(3)}>
              ← {c.backBtn}
            </Button>
            <Button onClick={() => setStep(5)}>
              {lang === "te" ? "వ్యూహాలను పోల్చండి" : "Compare Strategies"} →
            </Button>
          </div>
        </Card>
      )}

      {/* STEP 5: Compare Available Strategies */}
      {step === 5 && (
        <div className="space-y-6">
          {workerResult.missingWarnings.length > 0 && (
            <AlertBanner tone="warning" title="Verification Notice">
              {workerResult.missingWarnings.map((w, i) => (
                <p key={i}>{w}</p>
              ))}
            </AlertBanner>
          )}

          {/* Top KPI Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard
              label={lang === "te" ? "కనీస అమ్మకం" : "Min Bags for Cash"}
              value={
                workerResult.smallestFeasibleBags !== null
                  ? `${workerResult.smallestFeasibleBags} bags`
                  : "Infeasible"
              }
              sublabel={`of ${workerResult.totalBags} total bags`}
            />
            <MetricCard
              label={lang === "te" ? "నిల్వకు మిగిలినవి" : "Available to Store"}
              value={`${selectedEvaluation.retainedBags} bags`}
              sublabel={`${(selectedEvaluation.retainedProjectedGrams / 100_000).toFixed(2)} qtl projected`}
            />
            <MetricCard
              label={lang === "te" ? "ఈరోజు వచ్చే నగదు" : "Immediate Cash"}
              value={formatINR(selectedEvaluation.cashByDeadlinePaise)}
              sublabel={`After ${formatINR(selectedEvaluation.prepaidStoragePaise)} upfront rent`}
            />
            <MetricCard
              label={lang === "te" ? "బ్రేక్-ఈవెన్ ధర" : "Break-Even Price"}
              value={
                selectedBreakEven
                  ? `${formatINR(selectedBreakEven.wholeRupeeBreakEvenPerQtlPaise)}/qtl`
                  : "—"
              }
              sublabel={
                selectedBreakEven
                  ? `${selectedBreakEven.pctAboveCurrentOffer >= 0 ? "+" : ""}${selectedBreakEven.pctAboveCurrentOffer.toFixed(2)}% vs offer`
                  : "All bags sold"
              }
            />
          </div>

          {/* Horizontal Bag-Allocation Bar + Spoken Explanation */}
          <Card className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[var(--ink)]">
                  {lang === "te" ? "బస్తాల కేటాయింపు" : "Bag Allocation"}
                </h2>
                <p className="mt-1 text-sm font-medium text-[var(--forest)]">
                  {spokenSummaryText}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={handleSpeak}>
                  <Volume2 className="h-4 w-4" />
                  <span>{speaking ? c.replayBtn : c.readAloudBtn}</span>
                </Button>
                {speaking && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      stopSpeaking();
                      setSpeaking(false);
                    }}
                  >
                    <VolumeX className="h-4 w-4" />
                    <span>{c.stopSpeechBtn}</span>
                  </Button>
                )}
              </div>
            </div>

            {audioFallbackNote && (
              <p className="mt-2 text-xs text-[var(--muted)]">{audioFallbackNote}</p>
            )}

            <div className="mt-5">
              <div className="flex h-6 w-full overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] text-[11px] font-semibold">
                <div
                  className="flex items-center justify-center bg-[var(--forest)] text-white transition-all"
                  style={{
                    width: `${(selectedEvaluation.soldNowBags / workerResult.totalBags) * 100}%`
                  }}
                >
                  {selectedEvaluation.soldNowBags > 6
                    ? `Sell ${selectedEvaluation.soldNowBags}`
                    : ""}
                </div>
                <div
                  className="flex items-center justify-center bg-[var(--leaf)]/30 text-[var(--ink)] transition-all"
                  style={{
                    width: `${(selectedEvaluation.retainedBags / workerResult.totalBags) * 100}%`
                  }}
                >
                  {selectedEvaluation.retainedBags > 6
                    ? `Store ${selectedEvaluation.retainedBags}`
                    : ""}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <label htmlFor="sell-store-slider" className="font-medium text-[var(--ink)]">
                  Adjust split: Sell <strong>{sliderBags}</strong> bags now · Store{" "}
                  <strong>{selectedEvaluation.retainedBags}</strong> bags
                </label>
                <StatusBadge
                  tone={selectedEvaluation.isFeasible ? "success" : "error"}
                  label={
                    selectedEvaluation.isFeasible
                      ? `Deadline covered (+${formatINR(selectedEvaluation.cushionPaise)})`
                      : `Shortfall ${formatINR(selectedEvaluation.shortfallPaise)}`
                  }
                />
              </div>
              <input
                id="sell-store-slider"
                type="range"
                min={0}
                max={workerResult.totalBags}
                value={sliderBags}
                onChange={(e) =>
                  setSliderSelection({
                    digest: workerResult.inputDigest,
                    bags: Number(e.target.value)
                  })
                }
                className="mt-2 w-full accent-[var(--forest)]"
              />
            </div>
          </Card>

          {/* Compare 3 Strategies */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--ink)]">
                  {lang === "te" ? "అన్నీ ఇప్పుడే అమ్మండి" : "Sell everything now"}
                </h3>
                <StatusBadge
                  tone={sellAllEval.isFeasible ? "success" : "error"}
                  label={sellAllEval.isFeasible ? "Liquid" : "Short"}
                />
              </div>
              <div className="mt-3 text-xl font-semibold text-[var(--ink)]">
                {formatINR(workerResult.sellAllTodayNetPaise)}
              </div>
              <p className="mt-1 text-xs text-[var(--muted)]">
                ₹0 storage rent · Zero price-drop risk · No future upside
              </p>
            </Card>

            <Card className="border-[var(--forest)] p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--forest)]">
                  {lang === "te" ? "కొన్ని అమ్మి మిగతావి నిల్వ" : "Sell some & store rest"}
                </h3>
                <StatusBadge
                  tone={selectedEvaluation.isFeasible ? "success" : "error"}
                  label={selectedEvaluation.isFeasible ? "Recommended Split" : "Shortfall"}
                />
              </div>
              <div className="mt-3 text-xl font-semibold text-[var(--ink)]">
                {selectedEvaluation.soldNowBags} / {selectedEvaluation.retainedBags} bags
              </div>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Cash now: {formatINR(selectedEvaluation.cashByDeadlinePaise)} · Break-even:{" "}
                {selectedBreakEven
                  ? `${formatINR(selectedBreakEven.wholeRupeeBreakEvenPerQtlPaise)}/qtl`
                  : "—"}
              </p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--ink)]">
                  {lang === "te" ? "అన్నీ నిల్వ ఉంచండి" : "Store everything"}
                </h3>
                <StatusBadge
                  tone={storeAllEval.isFeasible ? "success" : "error"}
                  label={storeAllEval.isFeasible ? "Feasible" : "Infeasible"}
                />
              </div>
              <div className="mt-3 text-xl font-semibold text-[var(--ink)]">
                {storeAllEval.isFeasible
                  ? formatINR(storeAllEval.cashByDeadlinePaise)
                  : `-${formatINR(storeAllEval.shortfallPaise)}`}
              </div>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Upfront rent: {formatINR(storeAllEval.prepaidStoragePaise)} ·{" "}
                {storeAllEval.isFeasible
                  ? "Deadline covered by other cash/credit"
                  : "Fails cash payment deadline"}
              </p>
            </Card>
          </div>

          {/* Deterministic Break-Even Curve Chart */}
          {selectedBreakEven && (
            <Card className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[var(--ink)]">
                    {lang === "te"
                      ? "వివిధ భవిష్యత్ ధరల వద్ద మొత్తం రాబడి (Deterministic)"
                      : "Net Proceeds Across Future Quotes (Deterministic Analysis)"}
                  </h3>
                  <p className="text-xs text-[var(--muted)]">
                    Historical odds hidden when matched variety-grade history &lt; 5 years. Break-even line:{" "}
                    {formatINR(selectedBreakEven.wholeRupeeBreakEvenPerQtlPaise)}/qtl.
                  </p>
                </div>
                <span className="text-xs text-[var(--muted)]">
                  Engine v{workerResult.engineVersion}
                  {calcDurationMs !== null ? ` · ${calcDurationMs}ms` : ""}
                </span>
              </div>

              <div className="mt-4 overflow-x-auto">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="h-48 w-full min-w-[440px]"
                  role="img"
                  aria-label="Deterministic total proceeds across future chilli prices"
                >
                  <line
                    x1={50}
                    y1={sellAllY}
                    x2={svgW - 20}
                    y2={sellAllY}
                    stroke="var(--muted)"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={54}
                    y={Math.max(14, sellAllY - 6)}
                    fontSize="10"
                    fill="var(--muted)"
                  >
                    Sell-all baseline ({formatINR(workerResult.sellAllTodayNetPaise)})
                  </text>
                  <polyline
                    fill="none"
                    stroke="var(--forest)"
                    strokeWidth="2.5"
                    points={polyPoints}
                  />
                  {chartPoints.map((pt, i) => {
                    const { x, y } = toChartXY(i, pt.totalPaise);
                    return (
                      <g key={pt.q}>
                        <circle cx={x} cy={y} r="3.5" fill="var(--forest)" />
                        <text
                          x={x - 14}
                          y={svgH - 8}
                          fontSize="9"
                          fill="var(--muted)"
                        >
                          ₹{pt.q / 1000}k
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </Card>
          )}

          {creditTimeline && (
            <AlertBanner tone="warning" title="Conditional Warehouse Credit Cash Timeline">
              {creditTimeline.conditionalLabels.map((lbl, idx) => (
                <p key={idx}>• {lbl}</p>
              ))}
              {creditTimeline.worstShortfallPaise > 0 && (
                <p className="mt-1 font-semibold text-[var(--error)]">
                  Shortfall on {creditTimeline.worstShortfallDate}:{" "}
                  {formatINR(creditTimeline.worstShortfallPaise)}
                </p>
              )}
            </AlertBanner>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="outline" onClick={() => setStep(4)}>
              ← Edit Terms
            </Button>
            <Button
              variant="secondary"
              onClick={() => setShowSharePreview((v) => !v)}
            >
              <Share2 className="h-4 w-4" />
              <span>{c.sharePreviewTitle}</span>
            </Button>
          </div>

          {showSharePreview && (
            <Card className="bg-[var(--bg-subtle)] p-4 text-xs">
              <div className="font-semibold text-[var(--ink)]">
                Shareable Decision Summary (Private debts &amp; bank details omitted)
              </div>
              <pre className="mt-2 whitespace-pre-wrap font-sans text-sm text-[var(--ink)]">
                {spokenSummaryText}
              </pre>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
