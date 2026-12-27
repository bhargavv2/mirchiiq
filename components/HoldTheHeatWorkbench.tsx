"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  calculateHoldTheHeat,
  detectTenfoldUnitJump,
  evaluateBagSplit,
  evaluateDatedCreditTimeline,
  formatINR,
  HoldTheHeatInput,
  HoldTheHeatResult,
  LanguageCode,
  normalizeQuoteToPerQtlPaise,
  perQtlPaiseToPerKgPaise,
  QuoteUnit,
  rupeesToPaise,
  SIXTY_BAG_TEJA_FIXTURE,
  solveBreakEvenPrice,
  StorageBillingMode
} from "@/domain";
import type { WorkerCalculationResponse } from "@/workers/calculation.worker";
import { COPY } from "@/lib/i18n";
import { isSpeechAvailable, speakText, stopSpeaking } from "@/lib/speech";

interface HoldTheHeatWorkbenchProps {
  lang: LanguageCode;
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

function getBlankFormState(): FormState {
  return {
    ...getDemoFormState(),
    bags: 40,
    enteredQuoteRupees: 13500,
    cashDueRupees: 80000
  };
}

export function HoldTheHeatWorkbench({
  lang,
  isDemoMode = false
}: HoldTheHeatWorkbenchProps) {
  const c = COPY[lang];
  const [step, setStep] = useState<1 | 2 | 3>(isDemoMode ? 3 : 1);
  const [form, setForm] = useState<FormState>(() =>
    isDemoMode ? getDemoFormState() : getBlankFormState()
  );
  const [previousQuoteRupees, setPreviousQuoteRupees] = useState<number | null>(
    isDemoMode ? 14000 : 13500
  );
  const [tenfoldConfirmed, setTenfoldConfirmed] = useState(false);
  const [sliderSelection, setSliderSelection] = useState<{
    digest: string;
    bags: number;
  } | null>(null);
  const [asyncWorkerResult, setAsyncWorkerResult] = useState<HoldTheHeatResult | null>(
    null
  );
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
        alias: isDemoMode ? SIXTY_BAG_TEJA_FIXTURE.lot.alias : "Private Guest Lot",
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
          if (e.data.requestId !== latestReqId.current) {
            return; // Discard stale slider/input worker result
          }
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
        // Fallback already computed synchronously via syncResult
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
    const dueLine = c.dueLineTemplate(dueStr, form.dueDate);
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

  function handleClearSession() {
    stopSpeaking();
    setForm(getBlankFormState());
    setPreviousQuoteRupees(null);
    setTenfoldConfirmed(false);
    setShowSharePreview(false);
    setStep(1);
  }

  function handleQuoteChange(nextVal: number) {
    setTenfoldConfirmed(false);
    setForm((prev) => ({ ...prev, enteredQuoteRupees: nextVal }));
  }

  function handleSpeak() {
    setAudioFallbackNote(null);
    if (!isSpeechAvailable()) {
      setAudioFallbackNote(
        lang === "te"
          ? "ఈ బ్రౌజర్‌లో వాయిస్ ఆడియో అందుబాటులో లేదు — క్రింది టెక్స్ట్ సారాంశాన్ని చదవండి."
          : "Speech audio is disabled or unavailable on this device — showing readable summary below."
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
            ? "వాయిస్ ఆడియో ప్రారంభం కాలేదు — క్రింది టెక్స్ట్ సారాంశం చూడండి."
            : "Audio playback unavailable — read the summary text below."
        );
      }
    });
  }

  return (
    <div className="space-y-4">
      {isDemoMode && (
        <div
          role="note"
          className="rounded-lg border-l-4 border-[#B8332A] bg-[#FCECEB] px-4 py-3 text-sm font-medium text-[#5F1813]"
        >
          {c.demoBanner}
        </div>
      )}

      {/* Privacy Notice & Clear Controls for Shared Phones */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DCD7CC] bg-white px-4 py-2.5 text-xs text-[#3F4A45]">
        <span>{c.privateNotice}</span>
        <div className="flex items-center gap-2">
          {!isDemoMode && (
            <button
              type="button"
              onClick={() => {
                setForm(getDemoFormState());
                setPreviousQuoteRupees(14000);
                setStep(3);
              }}
              className="focus-ring rounded border border-[#113127] px-2.5 py-1 font-semibold text-[#113127] hover:bg-[#EDF3F0]"
            >
              {lang === "te" ? "60-బస్తాల ఉదాహరణ లోడ్ చేయి" : "Load 60-Bag Example"}
            </button>
          )}
          <button
            type="button"
            onClick={handleClearSession}
            className="focus-ring rounded bg-[#F1EEE6] px-2.5 py-1 font-semibold text-[#1A1F1C] hover:bg-[#E3DDD0]"
          >
            {c.clearSessionBtn}
          </button>
        </div>
      </div>

      {/* 3-Step Workflow Stepper */}
      <div
        role="tablist"
        aria-label="Workflow steps"
        className="grid grid-cols-3 gap-2"
      >
        {[
          { id: 1 as const, label: c.step1Title },
          { id: 2 as const, label: c.step2Title },
          { id: 3 as const, label: c.step3Title }
        ].map((s) => (
          <button
            key={s.id}
            role="tab"
            type="button"
            aria-selected={step === s.id}
            onClick={() => setStep(s.id)}
            className={`focus-ring rounded-lg border px-3 py-2 text-left text-xs font-semibold transition sm:text-sm ${
              step === s.id
                ? "border-[#113127] bg-[#113127] text-white"
                : "border-[#DCD7CC] bg-white text-[#1A1F1C] hover:bg-[#F3EFE6]"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* STEP 1: Capture Lot and Offer */}
      {step === 1 && (
        <section
          aria-labelledby="step1-heading"
          className="rounded-xl border border-[#DCD7CC] bg-white p-4 shadow-sm sm:p-6"
        >
          <h2 id="step1-heading" className="text-lg font-bold text-[#113127]">
            {c.step1Prompt}
          </h2>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium">
              <span>{c.bagsLabel}</span>
              <input
                type="number"
                min={1}
                max={2000}
                value={form.bags}
                onChange={(e) =>
                  setForm((p) => ({ ...p, bags: Number(e.target.value) }))
                }
                className="focus-ring mt-1 w-full rounded-md border border-[#C6C0B4] px-3 py-2 text-base"
              />
            </label>

            <label className="block text-sm font-medium">
              <span>{c.netKgPerBagLabel}</span>
              <input
                type="number"
                min={10}
                max={100}
                step={0.5}
                value={form.netKgPerBag}
                onChange={(e) =>
                  setForm((p) => ({ ...p, netKgPerBag: Number(e.target.value) }))
                }
                className="focus-ring mt-1 w-full rounded-md border border-[#C6C0B4] px-3 py-2 text-base"
              />
            </label>

            <label className="block text-sm font-medium">
              <span>{c.varietyLabel}</span>
              <select
                value={form.variety}
                onChange={(e) =>
                  setForm((p) => ({ ...p, variety: e.target.value }))
                }
                className="focus-ring mt-1 w-full rounded-md border border-[#C6C0B4] bg-white px-3 py-2 text-base"
              >
                <option value="Teja">Teja (తేజ)</option>
                <option value="Guntur-334">Guntur-334 / S4</option>
                <option value="Byadgi">Byadgi</option>
                <option value="Other">Other</option>
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block text-sm font-medium">
                <span>{c.cropStatusLabel}</span>
                <select
                  value={form.cropStatus}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      cropStatus: e.target.value as "new_crop" | "stored_stock"
                    }))
                  }
                  className="focus-ring mt-1 w-full rounded-md border border-[#C6C0B4] bg-white px-2 py-2 text-sm"
                >
                  <option value="new_crop">
                    {lang === "te" ? "కొత్త పంట" : "New crop"}
                  </option>
                  <option value="stored_stock">
                    {lang === "te" ? "నిల్వ సరుకు" : "Stored stock"}
                  </option>
                </select>
              </label>

              <label className="block text-sm font-medium">
                <span>{c.stalkStatusLabel}</span>
                <select
                  value={form.stalkStatus}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      stalkStatus: e.target.value as "with_stalk" | "without_stalk"
                    }))
                  }
                  className="focus-ring mt-1 w-full rounded-md border border-[#C6C0B4] bg-white px-2 py-2 text-sm"
                >
                  <option value="with_stalk">
                    {lang === "te" ? "తొడిమతో" : "With stalk"}
                  </option>
                  <option value="without_stalk">
                    {lang === "te" ? "తొడిమ లేకుండా" : "Stemless"}
                  </option>
                </select>
              </label>
            </div>

            <label className="block text-sm font-medium">
              <span>{c.quoteUnitLabel}</span>
              <select
                value={form.quoteUnit}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    quoteUnit: e.target.value as QuoteUnit
                  }))
                }
                className="focus-ring mt-1 w-full rounded-md border border-[#C6C0B4] bg-white px-3 py-2 text-base"
              >
                <option value="per_qtl">
                  {lang === "te" ? "క్వింటాలుకు (100 కిలోలు)" : "Per Quintal (100 kg)"}
                </option>
                <option value="per_kg">
                  {lang === "te" ? "కిలోకు (1 కిలో)" : "Per Kilogram (1 kg)"}
                </option>
              </select>
            </label>

            <label className="block text-sm font-medium">
              <span>{c.quoteValueLabel}</span>
              <input
                type="number"
                min={1}
                value={form.enteredQuoteRupees}
                onChange={(e) => handleQuoteChange(Number(e.target.value))}
                className="focus-ring mt-1 w-full rounded-md border border-[#C6C0B4] px-3 py-2 text-base"
              />
            </label>
          </div>

          {/* Always show BOTH units before proceeding (Page 5 requirement) */}
          <div className="mt-4 rounded-lg border border-[#D4E2DC] bg-[#F1F6F3] p-3 text-sm">
            <div className="font-semibold text-[#113127]">
              {lang === "te"
                ? "రెండు యూనిట్లలో ధర నిర్ధారణ:"
                : "Both units shown for confirmation:"}
            </div>
            <div className="mt-1 flex flex-wrap gap-4 text-[#1A1F1C]">
              <span>
                <strong>{bothUnitsDisplay.perQtlStr}</strong> / quintal
              </span>
              <span>
                <strong>{bothUnitsDisplay.perKgStr}</strong> / kg
              </span>
              <span>
                Total weight:{" "}
                <strong>
                  {((form.bags * form.netKgPerBag) / 100).toFixed(2)} qtl
                </strong>
              </span>
            </div>
          </div>

          {/* Tenfold unit jump confirmation banner */}
          {tenfoldCheck.flagged && !tenfoldConfirmed && (
            <div
              role="alert"
              className="mt-4 rounded-lg border-2 border-[#B8332A] bg-[#FCECEB] p-3 text-sm text-[#5F1813]"
            >
              <p className="font-semibold">
                {lang === "te" ? tenfoldCheck.messageTe : tenfoldCheck.messageEn}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTenfoldConfirmed(true);
                    setPreviousQuoteRupees(form.enteredQuoteRupees);
                  }}
                  className="focus-ring rounded bg-[#B8332A] px-3 py-1.5 text-xs font-semibold text-white"
                >
                  {lang === "te"
                    ? "అవును, యూనిట్ & ధర సరైనదే"
                    : "Confirm unit & price"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      quoteUnit: p.quoteUnit === "per_kg" ? "per_qtl" : "per_kg"
                    }))
                  }
                  className="focus-ring rounded border border-[#B8332A] bg-white px-3 py-1.5 text-xs font-semibold text-[#B8332A]"
                >
                  {lang === "te" ? "యూనిట్ మార్చు (kg/qtl)" : "Switch unit (kg/qtl)"}
                </button>
              </div>
            </div>
          )}

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              disabled={tenfoldCheck.flagged && !tenfoldConfirmed}
              onClick={() => {
                setPreviousQuoteRupees(form.enteredQuoteRupees);
                setStep(2);
              }}
              className="focus-ring rounded-lg bg-[#113127] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
            >
              {c.nextBtn} →
            </button>
          </div>
        </section>
      )}

      {/* STEP 2: Deadline, Charges, Settlement Date & Conditional Credit */}
      {step === 2 && (
        <section
          aria-labelledby="step2-heading"
          className="rounded-xl border border-[#DCD7CC] bg-white p-4 shadow-sm sm:p-6"
        >
          <h2 id="step2-heading" className="text-lg font-bold text-[#113127]">
            {c.step2Prompt}
          </h2>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium">
              <span>{c.cashDueLabel}</span>
              <input
                type="number"
                min={0}
                value={form.cashDueRupees}
                onChange={(e) =>
                  setForm((p) => ({ ...p, cashDueRupees: Number(e.target.value) }))
                }
                className="focus-ring mt-1 w-full rounded-md border border-[#C6C0B4] px-3 py-2 text-base"
              />
            </label>

            <label className="block text-sm font-medium">
              <span>{c.dueDateLabel}</span>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, dueDate: e.target.value }))
                }
                className="focus-ring mt-1 w-full rounded-md border border-[#C6C0B4] px-3 py-2 text-base"
              />
            </label>

            <label className="block text-sm font-medium">
              <span>{c.availableCashLabel}</span>
              <input
                type="number"
                min={0}
                value={form.availableCashRupees}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    availableCashRupees: Number(e.target.value)
                  }))
                }
                className="focus-ring mt-1 w-full rounded-md border border-[#C6C0B4] px-3 py-2 text-base"
              />
            </label>

            <div className="space-y-1">
              <label className="block text-sm font-medium">
                <span>{c.settlementDateLabel}</span>
                <input
                  type="date"
                  disabled={form.settlementUncertain}
                  value={form.settlementDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, settlementDate: e.target.value }))
                  }
                  className="focus-ring mt-1 w-full rounded-md border border-[#C6C0B4] px-3 py-2 text-base disabled:bg-gray-100"
                />
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-[#55615C]">
                <input
                  type="checkbox"
                  checked={form.settlementUncertain}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      settlementUncertain: e.target.checked
                    }))
                  }
                />
                {lang === "te"
                  ? "డబ్బు వచ్చే తేదీ ఇంకా ఖచ్చితం కాదు"
                  : "Buyer payment date is missing or uncertain"}
              </label>
            </div>

            <label className="block text-sm font-medium">
              <span>{c.commissionLabel}</span>
              <input
                type="number"
                min={0}
                max={20}
                step={0.1}
                value={form.commissionPct}
                onChange={(e) =>
                  setForm((p) => ({ ...p, commissionPct: Number(e.target.value) }))
                }
                className="focus-ring mt-1 w-full rounded-md border border-[#C6C0B4] px-3 py-2 text-base"
              />
            </label>

            <label className="block text-sm font-medium">
              <span>{c.handlingLabel}</span>
              <input
                type="number"
                min={0}
                value={form.handlingRupeesPerBag}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    handlingRupeesPerBag: Number(e.target.value)
                  }))
                }
                className="focus-ring mt-1 w-full rounded-md border border-[#C6C0B4] px-3 py-2 text-base"
              />
            </label>

            <label className="block text-sm font-medium">
              <span>{c.storageRateLabel}</span>
              <input
                type="number"
                min={0}
                value={form.storageRateRupeesPerBag}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    storageRateRupeesPerBag: Number(e.target.value)
                  }))
                }
                className="focus-ring mt-1 w-full rounded-md border border-[#C6C0B4] px-3 py-2 text-base"
              />
            </label>

            <label className="block text-sm font-medium">
              <span>{c.billingModeLabel}</span>
              <select
                value={form.billingMode}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    billingMode: e.target.value as StorageBillingMode
                  }))
                }
                className="focus-ring mt-1 w-full rounded-md border border-[#C6C0B4] bg-white px-3 py-2 text-sm"
              >
                <option value="upfront_per_retained_bag">
                  {lang === "te"
                    ? "ఈరోజే ముందుగా కట్టాలి (Upfront)"
                    : "Paid today upfront (reduces cash now)"}
                </option>
                <option value="at_withdrawal_per_retained_bag">
                  {lang === "te"
                    ? "సరుకు తీసేటప్పుడు కట్టాలి (At withdrawal)"
                    : "Payable at withdrawal (does not reduce cash now)"}
                </option>
              </select>
            </label>

            <label className="block text-sm font-medium">
              <span>{c.shrinkageLabel}</span>
              <input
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
                className="focus-ring mt-1 w-full rounded-md border border-[#C6C0B4] px-3 py-2 text-base"
              />
            </label>
          </div>

          {/* Warehouse Credit Toggle (Page 9: Default OFF) */}
          <div className="mt-5 rounded-lg border border-[#DCD7CC] bg-[#FAF8F4] p-4">
            <label className="flex items-center gap-2 text-sm font-semibold text-[#113127]">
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
              {lang === "te"
                ? "వేర్‌హౌస్ రసీదు రుణం (eNWR Pledge) షరతులతో చూపించు (డిఫాల్ట్: OFF)"
                : "Include conditional Warehouse Receipt Credit scenario (Default: OFF)"}
            </label>

            {form.creditEnabled && (
              <div className="mt-3 grid grid-cols-1 gap-3 border-t border-[#DCD7CC] pt-3 sm:grid-cols-3">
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
                    className="mt-1 w-full rounded border border-[#C6C0B4] bg-white px-2 py-1.5 text-sm"
                  >
                    <option value="in_progress">In progress (₹0 confirmed)</option>
                    <option value="approved">Approved with dated disbursement</option>
                    <option value="disbursed">Already disbursed</option>
                  </select>
                </label>
                <label className="block text-xs font-medium">
                  <span>Approved Net Advance (₹)</span>
                  <input
                    type="number"
                    min={0}
                    value={form.creditAdvanceRupees}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        creditAdvanceRupees: Number(e.target.value)
                      }))
                    }
                    className="mt-1 w-full rounded border border-[#C6C0B4] px-2 py-1.5 text-sm"
                  />
                </label>
                <label className="block text-xs font-medium">
                  <span>Actual Disbursement Date</span>
                  <input
                    type="date"
                    value={form.creditDisbursementDate}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        creditDisbursementDate: e.target.value
                      }))
                    }
                    className="mt-1 w-full rounded border border-[#C6C0B4] px-2 py-1.5 text-sm"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="mt-5 flex justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="focus-ring rounded-lg border border-[#C6C0B4] bg-white px-4 py-2 text-sm font-semibold"
            >
              ← {c.backBtn}
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="focus-ring rounded-lg bg-[#113127] px-5 py-2.5 text-sm font-semibold text-white"
            >
              {c.nextBtn} →
            </button>
          </div>
        </section>
      )}

      {/* STEP 3: Compare, Explain, Read-Aloud & Share Preview */}
      {step === 3 && workerResult && (
        <section
          aria-labelledby="step3-heading"
          className="space-y-4 rounded-xl border border-[#DCD7CC] bg-white p-4 shadow-sm sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="step3-heading" className="text-lg font-bold text-[#113127]">
                {c.step3Title}
              </h2>
              <p className="text-xs text-[#55615C]">
                Engine v{workerResult.engineVersion} • Digest {workerResult.inputDigest}
                {calcDurationMs !== null ? ` • ${calcDurationMs} ms` : ""}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSpeak}
                className="focus-ring rounded-md bg-[#113127] px-3 py-1.5 text-xs font-semibold text-white"
              >
                {speaking ? c.replayBtn : c.readAloudBtn}
              </button>
              {speaking && (
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setSpeaking(false);
                  }}
                  className="focus-ring rounded-md border border-[#B8332A] px-3 py-1.5 text-xs font-semibold text-[#B8332A]"
                >
                  {c.stopSpeechBtn}
                </button>
              )}
              <button
                type="button"
                onClick={() => setStep(2)}
                className="focus-ring rounded-md border border-[#C6C0B4] px-3 py-1.5 text-xs font-semibold"
              >
                ← {c.backBtn}
              </button>
            </div>
          </div>

          {audioFallbackNote && (
            <p className="rounded bg-[#FAF8F4] px-3 py-2 text-xs text-[#55615C]">
              {audioFallbackNote}
            </p>
          )}

          {/* Warnings for missing/uncertain settlement */}
          {workerResult.missingWarnings.length > 0 && (
            <div
              role="alert"
              className="rounded-lg border border-[#D9822B] bg-[#FFF8EC] p-3 text-sm text-[#7A4408]"
            >
              {workerResult.missingWarnings.map((w, i) => (
                <p key={i}>{w}</p>
              ))}
            </div>
          )}

          {/* Core Spoken Summary Card */}
          <div className="rounded-lg border border-[#D4E2DC] bg-[#F1F6F3] p-4">
            <p className="text-base font-bold text-[#113127]">
              {c.summaryTemplate(
                selectedEvaluation.soldNowBags,
                formatINR(selectedEvaluation.buyerPaysNowPaise)
              )}
            </p>
            <p className="mt-1 text-sm text-[#1A1F1C]">
              {c.dueLineTemplate(
                formatINR(selectedEvaluation.totalDueByDeadlinePaise),
                form.dueDate
              )}
            </p>
            {workerResult.smallestFeasibleBags !== null ? (
              <p className="mt-2 text-xs font-medium text-[#1B4739]">
                {lang === "te"
                  ? `కనీస అవసరమైన అమ్మకం: ${workerResult.smallestFeasibleBags} బస్తాలు`
                  : `Minimum feasible immediate sale: ${workerResult.smallestFeasibleBags} of ${workerResult.totalBags} bags`}
              </p>
            ) : (
              <p className="mt-2 text-xs font-semibold text-[#B8332A]">
                {lang === "te"
                  ? "ఈ షరతులతో గడువులోగా పూర్తి డబ్బు సరిపోవడం లేదు — క్రింద లోటు చూడండి."
                  : "No immediate split covers the deadline under these settlement/cash terms."}
              </p>
            )}
          </div>

          {/* Interactive Bag Split Slider */}
          <div className="rounded-lg border border-[#DCD7CC] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="bag-split-slider" className="text-sm font-semibold">
                {lang === "te"
                  ? `ఇప్పుడు అమ్మే బస్తాలు: ${sliderBags} (నిల్వ: ${selectedEvaluation.retainedBags})`
                  : `Bags sold now: ${sliderBags} (Retained in storage: ${selectedEvaluation.retainedBags})`}
              </label>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  selectedEvaluation.isFeasible
                    ? "bg-[#E2F3EA] text-[#113127]"
                    : "bg-[#FCECEB] text-[#B8332A]"
                }`}
              >
                {selectedEvaluation.isFeasible
                  ? `Covered (+${formatINR(selectedEvaluation.cushionPaise)} cushion)`
                  : `Shortfall: ${formatINR(selectedEvaluation.shortfallPaise)}`}
              </span>
            </div>

            <input
              id="bag-split-slider"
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
              className="mt-3 w-full accent-[#113127]"
            />

            {/* Itemized Cash Breakdown */}
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div className="rounded bg-[#FAF8F4] p-2.5">
                <div className="text-xs text-[#55615C]">Buyer pays</div>
                <div className="font-bold">
                  {formatINR(selectedEvaluation.buyerPaysNowPaise)}
                </div>
              </div>
              <div className="rounded bg-[#FAF8F4] p-2.5">
                <div className="text-xs text-[#55615C]">Upfront rent</div>
                <div className="font-bold">
                  {formatINR(selectedEvaluation.prepaidStoragePaise)}
                </div>
              </div>
              <div className="rounded bg-[#FAF8F4] p-2.5">
                <div className="text-xs text-[#55615C]">Cash by deadline</div>
                <div className="font-bold">
                  {formatINR(selectedEvaluation.cashByDeadlinePaise)}
                </div>
              </div>
              <div className="rounded bg-[#FAF8F4] p-2.5">
                <div className="text-xs text-[#55615C]">Sell-all today net</div>
                <div className="font-bold">
                  {formatINR(workerResult.sellAllTodayNetPaise)}
                </div>
              </div>
            </div>
          </div>

          {/* Break-even Price & Sensitivity Table */}
          {selectedBreakEven && (
            <div className="space-y-3 rounded-lg border border-[#DCD7CC] p-4">
              <h3 className="text-base font-bold text-[#113127]">{c.breakEvenTitle}</h3>
              <div className="flex flex-wrap items-baseline gap-4">
                <span className="text-2xl font-extrabold text-[#B8332A]">
                  {formatINR(selectedBreakEven.wholeRupeeBreakEvenPerQtlPaise)}/qtl
                </span>
                <span className="text-sm text-[#55615C]">
                  (Exact: ₹{(selectedBreakEven.exactBreakEvenPerQtlPaise / 100).toFixed(2)}/qtl •{" "}
                  {selectedBreakEven.pctAboveCurrentOffer >= 0 ? "+" : ""}
                  {selectedBreakEven.pctAboveCurrentOffer.toFixed(2)}% vs current offer)
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[#113127] text-white">
                      <th className="px-3 py-2">Future Quote</th>
                      <th className="px-3 py-2">Total Cash After Costs</th>
                      <th className="px-3 py-2">Vs Selling All Today</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedBreakEven.scenarios.map((row) => (
                      <tr
                        key={row.futureQuotePerQtlPaise}
                        className="border-b border-[#E7E2D8]"
                      >
                        <td className="px-3 py-2 font-medium">
                          {formatINR(row.futureQuotePerQtlPaise)}/qtl
                        </td>
                        <td className="px-3 py-2">
                          {formatINR(row.totalCashAfterCostsPaise)}
                        </td>
                        <td
                          className={`px-3 py-2 font-semibold ${
                            row.differenceVsSellAllPaise >= 0
                              ? "text-[#113127]"
                              : "text-[#B8332A]"
                          }`}
                        >
                          {formatINR(row.differenceVsSellAllPaise, { showSign: true })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Sensitivity Check */}
              <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-2 lg:grid-cols-4">
                {selectedBreakEven.sensitivities.map((s) => (
                  <div
                    key={s.label}
                    className="rounded border border-[#E7E2D8] bg-[#FAF8F4] p-2.5 text-xs"
                  >
                    <div className="text-[#55615C]">{s.label}</div>
                    <div className="mt-0.5 text-sm font-bold text-[#113127]">
                      {formatINR(s.wholeRupeeBreakEvenPerQtlPaise)}/qtl
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Conditional Warehouse Credit Timeline */}
          {creditTimeline && (
            <div className="rounded-lg border border-[#D9822B] bg-[#FFF8EC] p-4 text-sm">
              <h3 className="font-bold text-[#7A4408]">
                Conditional Warehouse Credit Cash Timeline
              </h3>
              {creditTimeline.conditionalLabels.map((lbl, idx) => (
                <p key={idx} className="mt-1 text-xs text-[#7A4408]">
                  • {lbl}
                </p>
              ))}
              {creditTimeline.worstShortfallPaise > 0 && (
                <p className="mt-2 font-bold text-[#B8332A]">
                  Timing Shortfall on {creditTimeline.worstShortfallDate}:{" "}
                  {formatINR(creditTimeline.worstShortfallPaise)}
                </p>
              )}
            </div>
          )}

          {/* Preview Message Before Sharing */}
          <div className="border-t border-[#E7E2D8] pt-3">
            <button
              type="button"
              onClick={() => setShowSharePreview((v) => !v)}
              className="focus-ring rounded-md border border-[#113127] px-3 py-1.5 text-xs font-semibold text-[#113127]"
            >
              {c.sharePreviewTitle}
            </button>
            {showSharePreview && (
              <div className="mt-2 rounded-lg border border-[#DCD7CC] bg-[#FAF8F4] p-3 text-xs">
                <p className="font-semibold text-[#113127]">
                  Note: Private cash needs & debt are excluded from buyer QR views.
                </p>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-sm text-[#1A1F1C]">
                  {spokenSummaryText}
                </pre>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
