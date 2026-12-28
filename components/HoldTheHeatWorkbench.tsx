"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Printer,
  ShieldCheck
} from "lucide-react";
import {
  calculateHoldTheHeat,
  formatINR,
  HoldTheHeatInput,
  normalizeQuoteToPerQtlPaise,
  paiseToRupees,
  QuoteUnit,
  rupeesToPaise,
  runDecisionScience,
  SIXTY_BAG_TEJA_FIXTURE,
  StorageBillingMode,
  SYNTHETIC_TEST_SEASONS
} from "@/domain";
import { csrfFetch } from "@/lib/csrfFetch";
import type {
  WorkerCalculationRequest,
  WorkerCalculationResponse
} from "@/workers/calculation.worker";
import { useApp } from "./AppContext";
import { ChilliSackIcon } from "./BrandLogo";
import {
  AlertBanner,
  Button,
  Card,
  CurrencyInput,
  PageHeader,
  QuantitySelector,
  StatusBadge,
  ToastBanner,
  TooltipNote
} from "./ui";

const MOBILE_STEPS = [
  { id: 0, en: "Lot & Offer", te: "లాట్ & ధర" },
  { id: 1, en: "Dues & Cash", te: "అవసరాలు" },
  { id: 2, en: "Storage Terms", te: "స్టోరేజ్" },
  { id: 3, en: "Result", te: "నిర్ణయం" }
];

export function HoldTheHeatWorkbench({
  isDemoMode = false
}: {
  isDemoMode?: boolean;
}) {
  const { lang } = useApp();

  // Primary inputs
  const [bagCount, setBagCount] = useState(SIXTY_BAG_TEJA_FIXTURE.lot.bagCount);
  const [kgPerBag, setKgPerBag] = useState(40);
  const [quoteUnit, setQuoteUnit] = useState<QuoteUnit>("per_qtl");
  const [offerRupees, setOfferRupees] = useState(14000);
  const [commissionPct, setCommissionPct] = useState(2);
  const [handlingRupeesPerBag, setHandlingRupeesPerBag] = useState(50);

  const [cashNeededRupees, setCashNeededRupees] = useState(120000);
  const [dueDate, setDueDate] = useState("2027-01-02");
  const [availableCashRupees, setAvailableCashRupees] = useState(0);

  const [storageRateRupees, setStorageRateRupees] = useState(130);
  const [billingMode, setBillingMode] = useState<StorageBillingMode>(
    "upfront_per_retained_bag"
  );
  const [weightLossPct, setWeightLossPct] = useState(3);

  // Advanced / progressive disclosure controls
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [creditEnabled, setCreditEnabled] = useState(false);
  const [approvedLoanRupees, setApprovedLoanRupees] = useState(80000);
  const [creditInterestPct, setCreditInterestPct] = useState(11);
  const [includeSyntheticHistory, setIncludeSyntheticHistory] = useState(isDemoMode);

  // Mobile progressive step (desktop shows split layout simultaneously)
  const [mobileStep, setMobileStep] = useState(0);
  const [showReportModal, setShowReportModal] = useState(false);
  const [hoveredPriceQtl, setHoveredPriceQtl] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Server verification state
  const [verifyingServer, setVerifyingServer] = useState(false);
  const [serverReceipt, setServerReceipt] = useState<{
    decisionId: string;
    integritySignature: string;
    calculationTimestamp: string;
    browserClaimOverridden: boolean;
  } | null>(null);

  // Build domain input
  const currentInput: HoldTheHeatInput = useMemo(() => {
    const enteredPaise = rupeesToPaise(offerRupees);
    const pricePerQtlPaise = normalizeQuoteToPerQtlPaise(enteredPaise, quoteUnit);

    return {
      ...SIXTY_BAG_TEJA_FIXTURE,
      lot: {
        ...SIXTY_BAG_TEJA_FIXTURE.lot,
        bagCount,
        netGramsPerBag: Math.round(kgPerBag * 1000)
      },
      offer: {
        ...SIXTY_BAG_TEJA_FIXTURE.offer,
        quoteUnit,
        enteredQuotePaise: enteredPaise,
        pricePerQtlPaise,
        commissionBps: Math.round(commissionPct * 100),
        handlingPaisePerBag: rupeesToPaise(handlingRupeesPerBag)
      },
      tariff: {
        ...SIXTY_BAG_TEJA_FIXTURE.tariff,
        billingMode,
        ratePaisePerBag: rupeesToPaise(storageRateRupees),
        prepaidPaisePerBag:
          billingMode === "split_prepaid_and_withdrawal"
            ? Math.round(rupeesToPaise(storageRateRupees) / 2)
            : undefined,
        withdrawalPaisePerBag:
          billingMode === "split_prepaid_and_withdrawal"
            ? Math.round(rupeesToPaise(storageRateRupees) / 2)
            : undefined
      },
      obligations: [
        {
          obligationId: "ob-primary",
          label: "Farmer cash requirement",
          amountDuePaise: rupeesToPaise(cashNeededRupees),
          dueDate
        }
      ],
      availableCashPaise: rupeesToPaise(availableCashRupees),
      futureWeightLossBps: Math.round(weightLossPct * 100),
      credit: creditEnabled
        ? {
            enabled: true,
            status: "approved",
            lenderName: "Cooperative Warehouse Credit",
            approvedNetAdvancePaise: rupeesToPaise(approvedLoanRupees),
            disbursementDate: "2026-12-30",
            repaymentDate: "2027-06-15",
            annualInterestBps: Math.round(creditInterestPct * 100),
            processingFeePaise: rupeesToPaise(1000),
            marginBps: 2500,
            maxPledgeableBags: bagCount,
            isEligibleWarehouseReceipt: true,
            lenderReleaseRequired: true,
            freshValuationRequired: false
          }
        : undefined
    };
  }, [
    bagCount,
    kgPerBag,
    quoteUnit,
    offerRupees,
    commissionPct,
    handlingRupeesPerBag,
    cashNeededRupees,
    dueDate,
    availableCashRupees,
    storageRateRupees,
    billingMode,
    weightLossPct,
    creditEnabled,
    approvedLoanRupees,
    creditInterestPct
  ]);

  // Synchronous fallback + Web Worker offload
  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);
  const [workerResponse, setWorkerResponse] =
    useState<WorkerCalculationResponse | null>(null);

  useEffect(() => {
    if (typeof Worker === "undefined") return;
    try {
      const w = new Worker(
        new URL("../workers/calculation.worker.ts", import.meta.url)
      );
      w.onmessage = (e: MessageEvent<WorkerCalculationResponse>) => {
        if (e.data.requestId === reqIdRef.current) {
          setWorkerResponse(e.data);
        }
      };
      workerRef.current = w;
      return () => w.terminate();
    } catch {
      return undefined;
    }
  }, []);

  useEffect(() => {
    if (!workerRef.current) return;
    const nextId = ++reqIdRef.current;
    const msg: WorkerCalculationRequest = {
      requestId: nextId,
      input: currentInput,
      seasons: includeSyntheticHistory ? SYNTHETIC_TEST_SEASONS : [],
      marketCriteria: {
        market: "Guntur",
        commodity: "Red Chilli (Dry)",
        variety: currentInput.lot.variety,
        grade: currentInput.lot.grade
      },
      seed: 20261228,
      maxDeadlineMissRate: 0,
      gapPreservationMode: "constant_ratio"
    };
    workerRef.current.postMessage(msg);
  }, [currentInput, includeSyntheticHistory]);

  const fallbackHoldTheHeat = useMemo(
    () => calculateHoldTheHeat(currentInput),
    [currentInput]
  );
  const fallbackScience = useMemo(
    () =>
      runDecisionScience({
        input: currentInput,
        seasons: includeSyntheticHistory ? SYNTHETIC_TEST_SEASONS : [],
        marketCriteria: {
          market: "Guntur",
          commodity: "Red Chilli (Dry)",
          variety: currentInput.lot.variety,
          grade: currentInput.lot.grade
        },
        seed: 20261228,
        simulationCount: 250,
        maxDeadlineMissRate: 0
      }),
    [currentInput, includeSyntheticHistory]
  );

  const holdTheHeat = workerResponse?.holdTheHeat ?? fallbackHoldTheHeat;
  const science = workerResponse?.decisionScience ?? fallbackScience;

  const sellBags = holdTheHeat.smallestFeasibleBags ?? bagCount;
  const storeBags = Math.max(0, bagCount - sellBags);
  const splitEval = holdTheHeat.smallestFeasibleEvaluation;

  // Compute representative sack visual count (capped at 24 icons so huge lots stay crisp)
  const sackVisualUnits = 24;
  const visualSellUnits = Math.round((sellBags / Math.max(1, bagCount)) * sackVisualUnits);

  // Compute store-everything baseline evaluation (index 0)
  const storeAllEval = holdTheHeat.allEvaluations[0] ?? null;
  const netImmediateCashPaise = splitEval
    ? splitEval.buyerPaysNowPaise - splitEval.prepaidStoragePaise
    : holdTheHeat.sellAllTodayNetPaise;

  async function verifyOnServer() {
    setVerifyingServer(true);
    try {
      const res = await csrfFetch("/api/decisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lotId: "demo-lot-60-teja",
          useSyntheticSeasonsForDemo: includeSyntheticHistory,
          claimedBrowserResult: {
            sellAllTodayNetPaise: holdTheHeat.sellAllTodayNetPaise,
            smallestFeasibleBags: holdTheHeat.smallestFeasibleBags,
            inputDigest: holdTheHeat.inputDigest
          },
          input: currentInput
        })
      });
      const json = await res.json();
      if (!res.ok) {
        setToast(json.error ?? "Server verification failed.");
        return;
      }
      setServerReceipt({
        decisionId: json.integrityRecord.decisionId,
        integritySignature: json.integrityRecord.integritySignature,
        calculationTimestamp: json.integrityRecord.calculationTimestamp,
        browserClaimOverridden: Boolean(json.browserClaimOverridden)
      });
      setToast(
        lang === "te"
          ? "సర్వర్ ధృవీకరణ పూర్తయింది — నివేదిక సిద్ధంగా ఉంది."
          : "Independently verified by server paise engine."
      );
    } catch {
      setToast("Network error during server verification.");
    } finally {
      setVerifyingServer(false);
    }
  }

  function handleCopySummary() {
    const breakEvenText = holdTheHeat.breakEven
      ? `${formatINR(holdTheHeat.breakEven.wholeRupeeBreakEvenPerQtlPaise)}/qtl`
      : "N/A";
    const lines = [
      `MirchiIQ Sell or Store Report (${bagCount} bags @ ${kgPerBag} kg)`,
      `Offer: ₹${offerRupees.toLocaleString("en-IN")} (${quoteUnit === "per_qtl" ? "per quintal" : "per kg"})`,
      `Allocation: Sell ${sellBags} bags now · Store ${storeBags} bags`,
      `Net immediate proceeds: ${formatINR(netImmediateCashPaise)}`,
      `Break-even future price: ${breakEvenText}`,
      `Assumptions: Weight loss ${weightLossPct}%, Commission ${commissionPct}%, Storage ₹${storageRateRupees}/bag`,
      `Note: Deterministic financial comparison only — not a guaranteed future profit prediction.`
    ].join("\n");
    navigator.clipboard?.writeText(lines);
    setToast(lang === "te" ? "సారాంశం కాపీ చేయబడింది." : "Summary copied to clipboard.");
  }

  const breakEvenPriceQtl = holdTheHeat.breakEven
    ? Math.round(paiseToRupees(holdTheHeat.breakEven.wholeRupeeBreakEvenPerQtlPaise))
    : null;

  return (
    <div className="space-y-8">
      <div className="no-print">
        <PageHeader
          eyebrow={
            isDemoMode
              ? "INTERACTIVE DEMO WORKBENCH · HOLDTHEHEAT ENGINE"
              : lang === "te"
                ? "అమ్ము లేదా నిల్వ · నిర్ణయ గణన"
                : "DECISION WORKBENCH · HOLDTHEHEAT"
          }
          title={lang === "te" ? "అమ్ము లేదా నిల్వ (Sell or Store)" : "Sell or Store"}
          subtitle={
            lang === "te"
              ? "మీ తక్షణ నగదు అవసరాలను తీర్చడానికి కనీసం ఎన్ని బస్తాలు ఇప్పుడే అమ్మాలో మరియు మిగిలిన బస్తాలకు బ్రేక్-ఈవెన్ ధర ఎంత ఉండాలో లెక్కించండి."
              : "Solve the minimum bags needed for immediate cash obligations, compare net proceeds across 3 strategies, and inspect break-even risk."
          }
          action={
            <div className="flex flex-wrap items-center gap-2">
              {isDemoMode && <StatusBadge tone="warning" label="Demo Benchmark" />}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setShowReportModal((v) => !v);
                }}
              >
                <span>{showReportModal ? "Hide Report" : "Shareable Report"}</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={verifyOnServer}
                disabled={verifyingServer}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{verifyingServer ? "Verifying..." : "Verify on Server"}</span>
              </Button>
            </div>
          }
        />
      </div>

      {/* Mobile Progressive Step Indicator */}
      <div className="no-print flex items-center justify-between gap-1 overflow-x-auto rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] p-1.5 lg:hidden">
        {MOBILE_STEPS.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setMobileStep(st.id)}
            className={`min-h-[38px] flex-1 whitespace-nowrap rounded-[8px] px-2.5 text-xs font-medium transition-colors ${
              mobileStep === st.id
                ? "bg-[var(--forest)] text-[#FAF8F3]"
                : "text-[var(--muted)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            {lang === "te" ? st.te : st.en}
          </button>
        ))}
      </div>

      {/* Desktop Split Panel: Left Inputs (5 cols) / Right Live Results (7 cols) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* LEFT: Guided Inputs */}
        <div className="no-print space-y-6 lg:col-span-5">
          {/* Step 0: Lot & Buyer Offer */}
          <Card className={`p-5 ${mobileStep !== 0 ? "hidden lg:block" : ""}`}>
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                1. {lang === "te" ? "లాట్ మరియు కొనుగోలుదారు ధర" : "Chilli Lot & Buyer Offer"}
              </h2>
              <span className="text-xs tabular-nums text-[var(--muted)]">
                {((bagCount * kgPerBag) / 100).toFixed(1)} qtl total
              </span>
            </div>

            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <QuantitySelector
                  label={lang === "te" ? "మొత్తం బస్తాలు" : "Available bags"}
                  value={bagCount}
                  onChange={setBagCount}
                  min={1}
                  max={2000}
                />
                <QuantitySelector
                  label={lang === "te" ? "బస్తా బరువు (kg)" : "Weight / bag (kg)"}
                  value={kgPerBag}
                  onChange={setKgPerBag}
                  min={10}
                  max={100}
                  unitLabel="kg"
                />
              </div>

              <div className="flex items-center justify-between rounded-[8px] bg-[var(--bg-subtle)] p-1">
                {(["per_qtl", "per_kg"] as QuoteUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => {
                      if (u === quoteUnit) return;
                      if (u === "per_kg") {
                        setOfferRupees(Math.max(1, Math.round(offerRupees / 100)));
                      } else {
                        setOfferRupees(Math.max(100, offerRupees * 100));
                      }
                      setQuoteUnit(u);
                    }}
                    className={`min-h-[36px] flex-1 rounded-[6px] text-xs font-medium transition-colors ${
                      quoteUnit === u
                        ? "bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs"
                        : "text-[var(--muted)]"
                    }`}
                  >
                    {u === "per_qtl" ? "₹ per Quintal (100 kg)" : "₹ per Kilogram"}
                  </button>
                ))}
              </div>

              <CurrencyInput
                label={
                  quoteUnit === "per_qtl"
                    ? lang === "te"
                      ? "ప్రస్తుత ధర (₹/క్వింటాల్)"
                      : "Current buyer offer (₹/quintal)"
                    : lang === "te"
                      ? "ప్రస్తుత ధర (₹/కిలో)"
                      : "Current buyer offer (₹/kg)"
                }
                valueRupees={offerRupees}
                onChangeRupees={setOfferRupees}
                step={quoteUnit === "per_qtl" ? 250 : 5}
              />

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--ink)]">
                    Commission (%)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={15}
                    step={0.5}
                    value={commissionPct}
                    onChange={(e) => setCommissionPct(Math.max(0, Number(e.target.value) || 0))}
                    className="min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm font-semibold tabular-nums focus-ring"
                  />
                </label>
                <CurrencyInput
                  label="Handling / bag (₹)"
                  valueRupees={handlingRupeesPerBag}
                  onChangeRupees={setHandlingRupeesPerBag}
                  step={10}
                />
              </div>
            </div>
          </Card>

          {/* Step 1: Cash Requirements */}
          <Card className={`p-5 ${mobileStep !== 1 ? "hidden lg:block" : ""}`}>
            <h2 className="border-b border-[var(--border)] pb-3 text-sm font-semibold text-[var(--ink)]">
              2. {lang === "te" ? "తక్షణ నగదు అవసరాలు" : "Cash Requirements & Deadline"}
            </h2>
            <div className="mt-4 space-y-4">
              <CurrencyInput
                label={lang === "te" ? "తక్షణమే కావలసిన నగదు (₹)" : "Cash needed immediately (₹)"}
                valueRupees={cashNeededRupees}
                onChangeRupees={setCashNeededRupees}
                step={5000}
              />
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[var(--ink)]">
                    Payment Due Date
                  </span>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm tabular-nums focus-ring"
                  />
                </label>
                <CurrencyInput
                  label="Cash already on hand (₹)"
                  valueRupees={availableCashRupees}
                  onChangeRupees={setAvailableCashRupees}
                  step={5000}
                />
              </div>
            </div>
          </Card>

          {/* Step 2: Storage Terms & Progressive Advanced Section */}
          <Card className={`p-5 ${mobileStep !== 2 ? "hidden lg:block" : ""}`}>
            <h2 className="border-b border-[var(--border)] pb-3 text-sm font-semibold text-[var(--ink)]">
              3. {lang === "te" ? "కోల్డ్ స్టోరేజ్ ఛార్జీలు & తరుగు" : "Storage Tariff & Shrinkage"}
            </h2>
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <CurrencyInput
                  label="Storage rent / bag (₹)"
                  valueRupees={storageRateRupees}
                  onChangeRupees={setStorageRateRupees}
                  step={10}
                />
                <label className="block space-y-1.5">
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink)]">
                    <span>Expected weight loss (%)</span>
                    <TooltipNote
                      label="Storage shrinkage note"
                      content="Cold-storage drying and moisture shrinkage vary by yard dryness; adjust based on facility experience."
                    />
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={25}
                    step={0.5}
                    value={weightLossPct}
                    onChange={(e) => setWeightLossPct(Math.max(0, Number(e.target.value) || 0))}
                    className="min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm font-semibold tabular-nums focus-ring"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[var(--ink)]">
                  Storage Billing Timing
                </span>
                <select
                  value={billingMode}
                  onChange={(e) => setBillingMode(e.target.value as StorageBillingMode)}
                  className="min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink)] focus-ring"
                >
                  <option value="upfront_per_retained_bag">
                    Prepaid per stored bag (due now)
                  </option>
                  <option value="at_withdrawal_per_retained_bag">
                    Paid at withdrawal
                  </option>
                  <option value="split_prepaid_and_withdrawal">
                    50% upfront + 50% at withdrawal
                  </option>
                </select>
              </label>

              {/* Expandable Advanced Financing & Simulation */}
              <div className="border-t border-[var(--border)] pt-3">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="flex w-full items-center justify-between py-1 text-xs font-semibold text-[var(--forest)]"
                >
                  <span>
                    {lang === "te"
                      ? "అధునాతన ఎంపికలు (రుణం / చారిత్రక దృశ్యాలు)"
                      : "Advanced financing (e-NWR) & historical mode"}
                  </span>
                  {showAdvanced ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>

                {showAdvanced && (
                  <div className="mt-3 space-y-3 rounded-[10px] bg-[var(--bg-subtle)] p-3.5 text-xs">
                    <label className="flex items-center gap-2 font-medium text-[var(--ink)]">
                      <input
                        type="checkbox"
                        checked={creditEnabled}
                        onChange={(e) => setCreditEnabled(e.target.checked)}
                      />
                      <span>Include approved warehouse loan (e-NWR credit)</span>
                    </label>
                    {creditEnabled && (
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <CurrencyInput
                          label="Approved advance (₹)"
                          valueRupees={approvedLoanRupees}
                          onChangeRupees={setApprovedLoanRupees}
                          step={5000}
                        />
                        <label className="block space-y-1.5">
                          <span className="text-xs font-medium text-[var(--ink)]">
                            Interest p.a. (%)
                          </span>
                          <input
                            type="number"
                            min={0}
                            max={36}
                            step={0.5}
                            value={creditInterestPct}
                            onChange={(e) =>
                              setCreditInterestPct(Math.max(0, Number(e.target.value) || 0))
                            }
                            className="min-h-[44px] w-full rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-sm font-semibold tabular-nums"
                          />
                        </label>
                      </div>
                    )}
                    <label className="flex items-center gap-2 font-medium text-[var(--ink)]">
                      <input
                        type="checkbox"
                        checked={includeSyntheticHistory}
                        onChange={(e) => setIncludeSyntheticHistory(e.target.checked)}
                      />
                      <span>Show illustrative synthetic historical fan (demo test)</span>
                    </label>
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Mobile step advance bar */}
          {mobileStep < 3 && (
            <div className="sticky bottom-16 z-20 lg:hidden">
              <Button
                variant="primary"
                size="lg"
                className="w-full shadow-md"
                onClick={() => setMobileStep((s) => Math.min(3, s + 1))}
              >
                <span>
                  {mobileStep === 2
                    ? lang === "te"
                      ? "ఫలితం చూడండి"
                      : "Calculate Split"
                    : lang === "te"
                      ? "తర్వాత దశ"
                      : "Continue"}
                </span>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        {/* RIGHT: Live Results */}
        <div
          className={`space-y-6 lg:col-span-7 ${
            mobileStep !== 3 ? "hidden lg:block" : ""
          }`}
        >
          {/* Main Headline & Signature Vector Bag Visualization */}
          <Card elevated className="p-6 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--mirchi)]">
                  {holdTheHeat.smallestFeasibleBags !== null
                    ? lang === "te"
                      ? "కనీస అమ్మకం సిఫార్సు"
                      : "RECOMMENDED ALLOCATION"
                    : lang === "te"
                      ? "నగదు లోటు హెచ్చరిక"
                      : "CASH SHORTFALL ALERT"}
                </p>
                <h2 className="mt-2 font-serif-display text-3xl text-[var(--ink)] sm:text-4xl">
                  {holdTheHeat.smallestFeasibleBags !== null ? (
                    lang === "te" ? (
                      <>
                        {sellBags} బస్తాలు అమ్మండి.{" "}
                        <span className="text-[var(--leaf)]">{storeBags} బస్తాలు నిల్వ చేయండి.</span>
                      </>
                    ) : (
                      <>
                        Sell {sellBags} bags.{" "}
                        <span className="text-[var(--leaf)]">Store {storeBags} bags.</span>
                      </>
                    )
                  ) : (
                    <span className="text-[var(--error)]">
                      {lang === "te"
                        ? "పూర్తి పంట అమ్మినా నగదు సరిపోదు"
                        : "Even selling 100% leaves a cash shortfall"}
                    </span>
                  )}
                </h2>
              </div>
              {serverReceipt && (
                <StatusBadge tone="success" label="Server Signed" />
              )}
            </div>

            {/* Proportional segmented bar + custom Chilli Sack SVG row */}
            <div className="mt-6">
              <div className="flex h-3.5 w-full overflow-hidden rounded-full border border-[var(--border)] bg-[var(--bg-subtle)]">
                <div
                  className="bg-[var(--mirchi)] transition-all duration-300"
                  style={{ width: `${(sellBags / Math.max(1, bagCount)) * 100}%` }}
                />
                <div
                  className="bg-[var(--leaf)] transition-all duration-300"
                  style={{ width: `${(storeBags / Math.max(1, bagCount)) * 100}%` }}
                />
              </div>

              <div className="mt-4 grid grid-cols-8 gap-1.5 sm:grid-cols-12">
                {Array.from({ length: sackVisualUnits }).map((_, idx) => (
                  <div key={idx} className="flex justify-center">
                    <ChilliSackIcon
                      variant={idx < visualSellUnits ? "sell" : "store"}
                      className="h-7 w-6 transition-all duration-200"
                    />
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-[var(--muted)]">
                Each icon represents ~{Math.max(1, Math.round(bagCount / sackVisualUnits))} bag(s) · Total conserved: {bagCount} bags
              </p>
            </div>

            {/* Subtle aligned financial ledger */}
            <div className="mt-6 divide-y divide-[var(--border)] border-t border-[var(--border)] text-sm">
              <div className="flex items-center justify-between py-3">
                <span className="text-[var(--muted)]">
                  {lang === "te" ? "ఇప్పుడే చేతికి వచ్చే నికర నగదు" : "Immediate net proceeds (after storage rent)"}
                </span>
                <span className="font-semibold tabular-nums text-[var(--ink)]">
                  {formatINR(netImmediateCashPaise)}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-[var(--muted)]">
                  {lang === "te" ? "నిల్వ చేసిన బస్తాలకు బ్రేక్-ఈవెన్ ధర" : "Required future price to break even"}
                </span>
                <span className="text-base font-semibold tabular-nums text-[var(--mirchi)]">
                  {holdTheHeat.breakEven
                    ? `${formatINR(holdTheHeat.breakEven.wholeRupeeBreakEvenPerQtlPaise)} / qtl`
                    : "All bags sold"}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-[var(--muted)]">
                  {lang === "te" ? "కోల్డ్ స్టోరేజ్ అంచనా ఖర్చు" : "Total carrying cost (prepaid + withdrawal)"}
                </span>
                <span className="font-semibold tabular-nums text-[var(--ink)]">
                  {splitEval
                    ? formatINR(splitEval.prepaidStoragePaise + splitEval.withdrawalStoragePaise)
                    : "₹0"}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-[var(--muted)]">
                  {lang === "te" ? "బరువు తరుగు అంచనా" : "Projected stored weight after shrinkage"}
                </span>
                <span className="font-semibold tabular-nums text-[var(--ink)]">
                  {splitEval
                    ? `${(splitEval.retainedProjectedGrams / 1000).toFixed(1)} kg (−${weightLossPct}%)`
                    : "0 kg"}
                </span>
              </div>
              <div className="flex items-center justify-between py-3">
                <span className="text-[var(--muted)]">
                  {lang === "te" ? "అవసరాల తర్వాత మిగులు / లోటు" : "Cash cushion / shortfall vs dues"}
                </span>
                <span
                  className={`font-semibold tabular-nums ${
                    splitEval && splitEval.shortfallPaise > 0
                      ? "text-[var(--error)]"
                      : "text-[var(--leaf)]"
                  }`}
                >
                  {splitEval
                    ? splitEval.shortfallPaise > 0
                      ? `Shortfall ${formatINR(splitEval.shortfallPaise)}`
                      : `+${formatINR(splitEval.cushionPaise)} cushion`
                    : "—"}
                </span>
              </div>
            </div>

            {holdTheHeat.missingWarnings.length > 0 && (
              <div className="mt-4">
                <AlertBanner tone="warning">
                  {holdTheHeat.missingWarnings[0]}
                </AlertBanner>
              </div>
            )}
          </Card>

          {/* 3-Strategy Comparison */}
          <Card className="p-5 sm:p-6">
            <h3 className="text-sm font-semibold uppercase tracking-[0.1em] text-[var(--muted)]">
              {lang === "te" ? "మూడు మార్గాల పోలిక" : "Three-Strategy Comparison"}
            </h3>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
              {/* Strategy 1: Sell Everything Now */}
              <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-canvas)] p-4">
                <p className="text-xs font-semibold text-[var(--muted)]">STRATEGY 1</p>
                <p className="mt-1 text-base font-semibold text-[var(--ink)]">
                  Sell all {bagCount} bags now
                </p>
                <p className="mt-2 text-xl font-semibold tabular-nums text-[var(--ink)]">
                  {formatINR(holdTheHeat.sellAllTodayNetPaise)}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                  Zero storage cost or shrinkage exposure; locks today&apos;s offer completely.
                </p>
              </div>

              {/* Strategy 2: Hybrid */}
              <div className="rounded-[10px] border-2 border-[var(--forest)] bg-[var(--bg-surface)] p-4">
                <p className="text-xs font-semibold text-[var(--forest)]">STRATEGY 2 · BALANCED</p>
                <p className="mt-1 text-base font-semibold text-[var(--ink)]">
                  Sell {sellBags} · Store {storeBags}
                </p>
                <p className="mt-2 text-xl font-semibold tabular-nums text-[var(--leaf)]">
                  {formatINR(netImmediateCashPaise)} cash
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                  Clears dues on time while keeping {storeBags} bags for future mandi upside above break-even.
                </p>
              </div>

              {/* Strategy 3: Store Everything */}
              <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-canvas)] p-4">
                <p className="text-xs font-semibold text-[var(--muted)]">STRATEGY 3</p>
                <p className="mt-1 text-base font-semibold text-[var(--ink)]">
                  Store all {bagCount} bags
                </p>
                <p className="mt-2 text-sm font-semibold tabular-nums text-[var(--ink)]">
                  {storeAllEval?.isFeasible ? (
                    <span className="text-[var(--leaf)]">Feasible with available cash</span>
                  ) : (
                    <span className="text-[var(--error)]">
                      Shortfall {storeAllEval ? formatINR(storeAllEval.shortfallPaise) : "—"}
                    </span>
                  )}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
                  Requires full liquidity or approved e-NWR credit to avoid distress borrowing.
                </p>
              </div>
            </div>
          </Card>

          {/* Interactive Break-Even & Scenario Visualization */}
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[var(--ink)]">
                  {science.publishedOddsAllowed
                    ? "Historical Scenario & Deterministic Break-Even Curve"
                    : "Deterministic Break-Even Sensitivity Curve"}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  {science.publishedOddsAllowed
                    ? `Using ${science.matchedSeasonCount} labelled seasons (${science.simulatedPathCount} seeded paths). Illustrative only — never a profit guarantee.`
                    : "Insufficient verified multi-season Guntur history loaded — displaying pure deterministic net payoff across future exit prices."}
                </p>
              </div>
              {breakEvenPriceQtl !== null && (
                <StatusBadge
                  tone="info"
                  label={`Break-even ₹${breakEvenPriceQtl.toLocaleString("en-IN")}/qtl`}
                />
              )}
            </div>

            {holdTheHeat.breakEven && holdTheHeat.breakEven.scenarios.length > 0 ? (
              <div className="mt-5">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
                  {holdTheHeat.breakEven.scenarios.slice(0, 5).map((sc) => {
                    const qtlRupees = Math.round(paiseToRupees(sc.futureQuotePerQtlPaise));
                    const positive = sc.differenceVsSellAllPaise >= 0;
                    const active = hoveredPriceQtl === qtlRupees;
                    return (
                      <button
                        key={qtlRupees}
                        type="button"
                        onMouseEnter={() => setHoveredPriceQtl(qtlRupees)}
                        onFocus={() => setHoveredPriceQtl(qtlRupees)}
                        className={`rounded-[10px] border p-3 text-left transition-colors focus-ring ${
                          active
                            ? "border-[var(--forest)] bg-[var(--bg-subtle)]"
                            : "border-[var(--border)] bg-[var(--bg-canvas)]"
                        }`}
                      >
                        <p className="text-[11px] text-[var(--muted)]">If future ₹{qtlRupees.toLocaleString("en-IN")}</p>
                        <p
                          className={`mt-1 text-sm font-semibold tabular-nums ${
                            positive ? "text-[var(--leaf)]" : "text-[var(--error)]"
                          }`}
                        >
                          {positive ? "+" : ""}
                          {formatINR(sc.differenceVsSellAllPaise)}
                        </p>
                        <p className="text-[10px] text-[var(--muted)]">vs selling all now</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="mt-3 text-xs text-[var(--muted)]">
                Zero bags remaining in storage under current parameters — no future market price exposure.
              </p>
            )}
          </Card>

          {/* Shareable / Print-Friendly Report */}
          {(showReportModal || serverReceipt) && (
            <Card className="print-break-inside-avoid border-[var(--sand)] p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--mirchi)]">
                    MIRCHIIQ DECISION LEDGER REPORT
                  </p>
                  <h3 className="mt-1 font-serif-display text-2xl text-[var(--ink)]">
                    {bagCount} Bags · Sell {sellBags} / Store {storeBags}
                  </h3>
                  {serverReceipt && (
                    <p className="mt-1 text-xs tabular-nums text-[var(--muted)]">
                      Server ID: {serverReceipt.decisionId} · Timestamp:{" "}
                      {serverReceipt.calculationTimestamp}
                    </p>
                  )}
                </div>
                <div className="no-print flex gap-2">
                  <Button variant="secondary" size="sm" onClick={handleCopySummary}>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => window.print()}
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Print</span>
                  </Button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                <div className="space-y-1.5">
                  <p className="font-semibold text-[var(--ink)]">Assumptions Used</p>
                  <p className="text-[var(--muted)]">
                    Buyer Offer: ₹{offerRupees.toLocaleString("en-IN")} ({quoteUnit}) · Commission {commissionPct}% · Handling ₹{handlingRupeesPerBag}/bag
                  </p>
                  <p className="text-[var(--muted)]">
                    Storage Rent: ₹{storageRateRupees}/bag ({billingMode}) · Weight Shrinkage {weightLossPct}%
                  </p>
                </div>
                <div className="space-y-1.5 rounded-[8px] bg-[var(--bg-subtle)] p-3">
                  <p className="font-semibold text-[var(--ink)]">తెలుగు సారాంశం (Telugu Summary)</p>
                  <p className="text-[var(--muted)]">
                    తక్షణ నగదు అవసరం ₹{cashNeededRupees.toLocaleString("en-IN")} తీర్చడానికి {sellBags} బస్తాలు అమ్మి, మిగిలిన {storeBags} బస్తాలు కోల్డ్ స్టోరేజ్‌లో ఉంచవచ్చు. భవిష్యత్ బ్రేక్-ఈవెన్ ధర {breakEvenPriceQtl ? `₹${breakEvenPriceQtl.toLocaleString("en-IN")}/క్విం.` : "—"}.
                  </p>
                </div>
              </div>

              <p className="mt-4 flex items-start gap-2 text-[11px] text-[var(--muted)]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warning)]" />
                <span>
                  Methodology disclaimer: Arithmetic uses deterministic integer paise precision. Market forecasts are inherently uncertain and past seasonal patterns do not guarantee future mandi prices.
                </span>
              </p>
            </Card>
          )}
        </div>
      </div>

      <ToastBanner
        open={Boolean(toast)}
        tone="success"
        message={toast}
        onClose={() => setToast(null)}
      />
    </div>
  );
}
