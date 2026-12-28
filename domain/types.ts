export const ENGINE_VERSION = "1.0.0" as const;

export type Paise = number; // Integer: 1 INR = 100 paise
export type Grams = number; // Integer: 1 kg = 1,000 g; 1 quintal = 100,000 g
export type Bps = number; // Integer basis points: 1% = 100 bps

export type LanguageCode = "te" | "en";
export type QuoteUnit = "per_kg" | "per_qtl";
export type CropStatus = "new_crop" | "stored_stock";
export type StalkStatus = "with_stalk" | "without_stalk";
export type StorageBillingMode =
  | "upfront_per_retained_bag"
  | "at_withdrawal_per_retained_bag"
  | "split_prepaid_and_withdrawal";

export interface BagGroup {
  groupId: string;
  label: string;
  bagCount: number;
  netGramsPerBag: Grams;
}

export interface LotSpec {
  lotId: string;
  alias: string;
  variety: string;
  cropYear: number;
  cropStatus: CropStatus;
  grade: string;
  stalkStatus: StalkStatus;
  bagCount: number;
  netGramsPerBag: Grams;
  bagGroups?: BagGroup[];
}

export interface OfferSpec {
  quoteUnit: QuoteUnit;
  enteredQuotePaise: Paise;
  pricePerQtlPaise: Paise;
  saleDate: string; // YYYY-MM-DD
  settlementDate: string | null; // YYYY-MM-DD
  settlementUncertain?: boolean;
  commissionBps: Bps;
  handlingPaisePerBag: Paise;
  fixedSaleChargesPaise: Paise;
  moistureCutBps?: Bps;
}

export interface StorageTariff {
  tariffId: string;
  facilityName: string;
  billingMode: StorageBillingMode;
  ratePaisePerBag: Paise;
  prepaidPaisePerBag?: Paise;
  withdrawalPaisePerBag?: Paise;
  additionalCarryingPaisePerBag?: Paise;
  weightBandMinGrams: Grams;
  weightBandMaxGrams: Grams;
  billingPeriodDays: number;
  includedServices: string[];
  effectiveFrom: string; // YYYY-MM-DD
  effectiveUntil: string | null;
  source: string;
}

export interface CashObligation {
  obligationId: string;
  label: string;
  amountDuePaise: Paise;
  dueDate: string; // YYYY-MM-DD
}

export interface CreditTerms {
  enabled: boolean;
  status: "none" | "in_progress" | "approved" | "disbursed";
  lenderName: string;
  approvedNetAdvancePaise: Paise;
  disbursementDate: string | null; // YYYY-MM-DD
  repaymentDate: string | null; // YYYY-MM-DD
  annualInterestBps: Bps;
  processingFeePaise: Paise;
  marginBps: Bps;
  maxPledgeableBags: number;
  isEligibleWarehouseReceipt: boolean;
  lenderReleaseRequired: boolean;
  freshValuationRequired: boolean;
}

export interface HoldTheHeatInput {
  lot: LotSpec;
  offer: OfferSpec;
  tariff: StorageTariff;
  obligations: CashObligation[];
  availableCashPaise: Paise;
  futureWeightLossBps: Bps;
  futureQualityDeductionBps?: Bps;
  futureFixedChargesPaise?: Paise;
  futureSaleDate?: string;
  credit?: CreditTerms;
}

export interface BagSplitEvaluation {
  soldNowBags: number;
  retainedBags: number;
  buyerPaysNowPaise: Paise;
  prepaidStoragePaise: Paise;
  withdrawalStoragePaise: Paise;
  cashByDeadlinePaise: Paise;
  totalDueByDeadlinePaise: Paise;
  shortfallPaise: Paise;
  cushionPaise: Paise;
  isFeasible: boolean;
  retainedInitialGrams: Grams;
  retainedProjectedGrams: Grams;
  missingOrUncertainSettlement: boolean;
  settlementAfterDeadline: boolean;
}

export interface BreakEvenResult {
  soldNowBags: number;
  retainedBags: number;
  exactBreakEvenPerQtlPaise: number;
  wholeRupeeBreakEvenPerQtlPaise: Paise;
  pctAboveCurrentOffer: number;
  sellAllTodayNetPaise: Paise;
  scenarios: Array<{
    futureQuotePerQtlPaise: Paise;
    totalCashAfterCostsPaise: Paise;
    differenceVsSellAllPaise: Paise;
  }>;
  sensitivities: Array<{
    label: string;
    weightLossBps: Bps;
    additionalCarryingPaisePerBag: Paise;
    wholeRupeeBreakEvenPerQtlPaise: Paise;
  }>;
}

export interface HoldTheHeatResult {
  engineVersion: string;
  inputDigest: string;
  totalBags: number;
  totalInitialGrams: Grams;
  netProceedsPerBagNowPaise: Paise;
  sellAllTodayNetPaise: Paise;
  smallestFeasibleBags: number | null;
  smallestFeasibleEvaluation: BagSplitEvaluation | null;
  allEvaluations: BagSplitEvaluation[];
  breakEven: BreakEvenResult | null;
  missingWarnings: string[];
}

export interface DryingReading {
  readingId: string;
  seriesId: string;
  deviceEventId: string;
  capturedAtUtc: string;
  serverReceivedAtUtc: string;
  trayTareGrams: Grams;
  grossGrams: Grams;
  netGrams: Grams;
  meterMoisturePct?: number | null;
  observationNote: string;
  spillLogged?: boolean;
  rewettingLogged?: boolean;
  sampleSwapped?: boolean;
  materialRemoved?: boolean;
  correctionOfReadingId?: string | null;
  operatorId?: string | null;
}

export interface DryingSeriesInput {
  seriesId: string;
  lotId: string;
  trayLabel: string;
  initialMoisturePct: number | null;
  initialMoistureMethod: "meter" | "lab" | "unknown";
  readings: DryingReading[];
}

export interface DryingEstimateResult {
  seriesId: string;
  status: "valid_estimate" | "weight_change_only" | "suspended_conflict" | "rejected_solids_exceed_weight";
  initialNetGrams: Grams | null;
  latestNetGrams: Grams | null;
  weightLossGrams: Grams | null;
  weightLossPct: number | null;
  drySolidsGrams: number | null;
  estimatedMoisturePct: number | null;
  enamReferenceBand: "up_to_10" | "10_1_to_10_5" | "10_6_to_11" | "above_11" | "unavailable";
  isFoodSafetyProof: false;
  isExportEligibilityProof: false;
  aflatoxinTested: false;
  reasons: string[];
}

export interface WeatherForecastPoint {
  hourUtc: string;
  hourIst: string;
  precipitationMm: number;
  rainProbabilityPct: number;
  temperatureC?: number | null;
  relativeHumidityPct?: number | null;
  windSpeedKmh?: number | null;
  modelUpdatedUtc: string;
  expiresAtUtc: string;
}

export interface WeatherCurrentConditions {
  temperatureC: number;
  relativeHumidityPct: number;
  windSpeedKmh: number;
  precipitationMm: number;
  observedIst: string;
}

export interface ChilliLocationHub {
  locationId: string;
  district: string;
  mandalOrMarket: string;
  lat: number;
  lon: number;
  regionType: string;
}

export interface WeatherAdvisoryResult {
  status: "available" | "unavailable_expired" | "unavailable_missing";
  provider: string;
  attributionRequired: string;
  isNonCommercialHostedTier: boolean;
  yardCoverMinutes: number;
  maxRainProbabilityPct: number | null;
  alertRecommended: boolean;
  nextRainWindowIst: string | null;
  modelUpdatedIst: string | null;
  points: WeatherForecastPoint[];
  advisoryNote: string;
  locationLabel?: string;
  coordinates?: { lat: number; lon: number };
  currentConditions?: WeatherCurrentConditions | null;
  availableLocations?: ChilliLocationHub[];
  fetchedAtUtc?: string;
}

export interface ChilliVarietySpec {
  varietyId: string;
  canonicalName: string;
  teluguName: string;
  marketAlias: string;
  typicalUse: string;
  source: string;
  verificationStatus: string;
}

export interface MarketObservation {
  source: string;
  market: string;
  commodity: string;
  cropType: "dried_pod" | "green_chilli";
  variety: string;
  grade: string;
  unit: "Rs/Quintal" | "Rs/Kg";
  date: string; // YYYY-MM-DD
  minPricePaise: Paise;
  modalPricePaise: Paise;
  maxPricePaise: Paise;
  arrivalsQuintals: number | null;
  revision: number;
}

export interface HistoricalSeason {
  seasonLabel: string;
  market: string;
  commodity: string;
  variety: string;
  grade: string;
  startWindowDate: string;
  endWindowDate: string;
  startModalPricePaise: Paise;
  endModalPricePaise: Paise;
  monthlyPricesPaise?: Paise[];
}

export interface DecisionScienceResult {
  engineVersion: string;
  seed: number;
  evidenceStatus: "insufficient_history" | "historical_simulation_ready";
  matchedSeasonCount: number;
  uniqueUnderlyingSeasons: number;
  simulatedPathCount: number;
  publishedOddsAllowed: boolean;
  gapPreservationMode: "constant_ratio" | "constant_rupee_diff";
  rankingRuleSummary: string;
  fundingGapIfAllFailPaise: Paise | null;
  rankedSplits: Array<{
    soldNowBags: number;
    retainedBags: number;
    transactionCount: number;
    deadlineMissRate: number;
    medianTotalProceedsPaise: Paise;
    worstTotalProceedsPaise: Paise;
    maxShortfallPaise: Paise;
    feasibleUnderLimit: boolean;
  }>;
  representativePaths: Array<{
    seasonLabel: string;
    ratio: number;
    projectedPricePerQtlPaise: Paise;
  }>;
  exclusions: string[];
}

export interface LotInventoryState {
  lotId: string;
  revision: number;
  startingBags: number;
  confirmedAddedBags: number;
  freeBags: number;
  storedUnpledgedBags: number;
  pledgedBags: number;
  soldBags: number;
  documentedRemovedBags: number;
  netGrams: Grams;
}

export type StockEventType =
  | "RECEIPT"
  | "TRANSFER_TO_STORAGE"
  | "PLEDGE"
  | "RELEASE_PLEDGE"
  | "SALE"
  | "LOSS_OR_REMOVAL"
  | "REPACK_SPLIT";

export interface StockEventRequest {
  lotId: string;
  expectedRevision: number;
  idempotencyKey: string;
  actorId: string;
  eventType: StockEventType;
  bagDelta: number;
  netGramsDelta: Grams;
  note?: string;
}

export interface PublicPassportFields {
  lotAlias: string;
  variety: string;
  cropYear: number;
  cropStatus: CropStatus;
  stalkStatus: StalkStatus;
  bagCount: number;
  recordedDates: string[];
  dryingMethodSummary: string;
  latestMoistureEstimatePct: number | null;
  latestMeterReadingPct: number | null;
  evidenceStatus: string;
  missingTests: string[];
}
