import {
  DryingSeriesInput,
  HistoricalSeason,
  HoldTheHeatInput,
  LotInventoryState,
  WeatherForecastPoint
} from "./types";

/**
 * Page 7 & Page 8 Worked Case: 60 bags of Teja synthetic test fixture.
 */
export const SIXTY_BAG_TEJA_FIXTURE: HoldTheHeatInput = {
  lot: {
    lotId: "demo-lot-60-teja",
    alias: "Demo Lot #01 (Synthetic Teja)",
    variety: "Teja",
    cropYear: 2026,
    cropStatus: "new_crop",
    grade: "UNSPECIFIED",
    stalkStatus: "with_stalk",
    bagCount: 60,
    netGramsPerBag: 40_000
  },
  offer: {
    quoteUnit: "per_qtl",
    enteredQuotePaise: 1_400_000, // ₹14,000/qtl
    pricePerQtlPaise: 1_400_000,
    saleDate: "2026-12-28",
    settlementDate: "2026-12-30",
    settlementUncertain: false,
    commissionBps: 200, // 2%
    handlingPaisePerBag: 5_000, // ₹50 per sold bag
    fixedSaleChargesPaise: 0
  },
  tariff: {
    tariffId: "demo-tariff-guntur-upfront",
    facilityName: "Synthetic Guntur Cold Store (Demo Tariff)",
    billingMode: "upfront_per_retained_bag",
    ratePaisePerBag: 13_000, // ₹130 per retained bag paid today
    weightBandMinGrams: 40_000,
    weightBandMaxGrams: 50_000,
    billingPeriodDays: 180,
    includedServices: ["Cold storage (demo seasonal band)", "Standard stacking"],
    effectiveFrom: "2026-12-01",
    effectiveUntil: "2027-06-30",
    source: "Synthetic fixture matching Page 7-8 guide"
  },
  obligations: [
    {
      obligationId: "ob-1",
      label: "Input & labour settlement due this week",
      amountDuePaise: 12_000_000, // ₹1,20,000
      dueDate: "2027-01-02"
    }
  ],
  availableCashPaise: 0,
  futureWeightLossBps: 300, // 3% over whole hold
  futureQualityDeductionBps: 0,
  futureFixedChargesPaise: 0,
  credit: {
    enabled: false,
    status: "none",
    lenderName: "Indian Overseas Bank (Reference Scheme)",
    approvedNetAdvancePaise: 0,
    disbursementDate: null,
    repaymentDate: null,
    annualInterestBps: 975,
    processingFeePaise: 0,
    marginBps: 2500,
    maxPledgeableBags: 37,
    isEligibleWarehouseReceipt: false,
    lenderReleaseRequired: true,
    freshValuationRequired: true
  }
};

export const SIXTY_BAG_INVENTORY_FIXTURE: LotInventoryState = {
  lotId: "demo-lot-60-teja",
  revision: 1,
  startingBags: 60,
  confirmedAddedBags: 0,
  freeBags: 60,
  storedUnpledgedBags: 0,
  pledgedBags: 0,
  soldBags: 0,
  documentedRemovedBags: 0,
  netGrams: 2_400_000
};

/**
 * Page 3: ANGRAU Chilli Outlook (June 2023 - May 2024), Table 5 reference series.
 * Note: "Normal" and "Special" are the report's groupings; neither identifies a specific farmer's Teja grade.
 */
export const ANGRAU_2023_2024_SERIES = [
  { month: "Jun 2023", arrivalsQuintals: 392838, normalRsQtl: 20571, specialRsQtl: 21921 },
  { month: "Jul 2023", arrivalsQuintals: null, normalRsQtl: 21100, specialRsQtl: 21850 },
  { month: "Aug 2023", arrivalsQuintals: null, normalRsQtl: 21200, specialRsQtl: 21500 },
  { month: "Sep 2023", arrivalsQuintals: null, normalRsQtl: 21050, specialRsQtl: 21200 },
  { month: "Oct 2023", arrivalsQuintals: null, normalRsQtl: 21150, specialRsQtl: 21250 },
  { month: "Nov 2023", arrivalsQuintals: null, normalRsQtl: 20950, specialRsQtl: 21100 },
  { month: "Dec 2023", arrivalsQuintals: null, normalRsQtl: 19950, specialRsQtl: 20750 },
  { month: "Jan 2024", arrivalsQuintals: null, normalRsQtl: 18500, specialRsQtl: 18450 },
  { month: "Feb 2024", arrivalsQuintals: 1088789, normalRsQtl: 16762, specialRsQtl: 18264 },
  { month: "Mar 2024", arrivalsQuintals: 889781, normalRsQtl: 15528, specialRsQtl: 19389 },
  { month: "Apr 2024", arrivalsQuintals: 584139, normalRsQtl: 13100, specialRsQtl: 17967 },
  { month: "May 2024", arrivalsQuintals: 100560, normalRsQtl: 13262, specialRsQtl: 18367 }
];

export const DEMO_DRYING_SERIES_FIXTURE: DryingSeriesInput = {
  seriesId: "demo-tray-series-01",
  lotId: "demo-lot-60-teja",
  trayLabel: "Tray A-1 (Synthetic Demo)",
  initialMoisturePct: 75,
  initialMoistureMethod: "meter",
  readings: [
    {
      readingId: "read-1",
      seriesId: "demo-tray-series-01",
      deviceEventId: "dev-evt-1",
      capturedAtUtc: "2026-12-24T04:00:00Z",
      serverReceivedAtUtc: "2026-12-24T04:00:10Z",
      trayTareGrams: 420,
      grossGrams: 1420,
      netGrams: 1000,
      meterMoisturePct: 75.0,
      observationNote: "Fresh harvest sample placed on labelled tray A-1"
    },
    {
      readingId: "read-2",
      seriesId: "demo-tray-series-01",
      deviceEventId: "dev-evt-2",
      capturedAtUtc: "2026-12-27T04:00:00Z",
      serverReceivedAtUtc: "2026-12-27T04:00:10Z",
      trayTareGrams: 420,
      grossGrams: 705,
      netGrams: 285,
      meterMoisturePct: 12.1,
      observationNote: "Day 4 morning weigh-in; pods uniform crimson"
    }
  ]
};

export const DEMO_WEATHER_POINTS_FIXTURE: WeatherForecastPoint[] = [
  {
    hourUtc: "2026-12-28T06:30:00Z",
    hourIst: "28 Dec, 12:00 pm IST",
    precipitationMm: 0.0,
    rainProbabilityPct: 10,
    modelUpdatedUtc: "2026-12-28T00:00:00Z",
    expiresAtUtc: "2027-12-28T12:00:00Z"
  },
  {
    hourUtc: "2026-12-28T09:30:00Z",
    hourIst: "28 Dec, 03:00 pm IST",
    precipitationMm: 0.2,
    rainProbabilityPct: 25,
    modelUpdatedUtc: "2026-12-28T00:00:00Z",
    expiresAtUtc: "2027-12-28T12:00:00Z"
  },
  {
    hourUtc: "2026-12-28T12:30:00Z",
    hourIst: "28 Dec, 06:00 pm IST",
    precipitationMm: 1.4,
    rainProbabilityPct: 55,
    modelUpdatedUtc: "2026-12-28T00:00:00Z",
    expiresAtUtc: "2027-12-28T12:00:00Z"
  }
];

/**
 * Redacted synthetic multi-season fixture for backtest & simulation unit tests ONLY.
 * In production, live historical simulation requires >= 5 verified matched seasons from AGMARKNET.
 */
export const SYNTHETIC_TEST_SEASONS: HistoricalSeason[] = [
  {
    seasonLabel: "2019-20 (Test Fixture)",
    market: "Guntur",
    commodity: "Red Chilli (Dry)",
    variety: "Teja",
    grade: "UNSPECIFIED",
    startWindowDate: "2020-02-15",
    endWindowDate: "2020-07-15",
    startModalPricePaise: 1_200_000,
    endModalPricePaise: 1_320_000
  },
  {
    seasonLabel: "2020-21 (Test Fixture)",
    market: "Guntur",
    commodity: "Red Chilli (Dry)",
    variety: "Teja",
    grade: "UNSPECIFIED",
    startWindowDate: "2021-02-15",
    endWindowDate: "2021-07-15",
    startModalPricePaise: 1_300_000,
    endModalPricePaise: 1_261_000
  },
  {
    seasonLabel: "2021-22 (Test Fixture)",
    market: "Guntur",
    commodity: "Red Chilli (Dry)",
    variety: "Teja",
    grade: "UNSPECIFIED",
    startWindowDate: "2022-02-15",
    endWindowDate: "2022-07-15",
    startModalPricePaise: 1_550_000,
    endModalPricePaise: 1_860_000
  },
  {
    seasonLabel: "2022-23 (Test Fixture)",
    market: "Guntur",
    commodity: "Red Chilli (Dry)",
    variety: "Teja",
    grade: "UNSPECIFIED",
    startWindowDate: "2023-02-15",
    endWindowDate: "2023-07-15",
    startModalPricePaise: 1_900_000,
    endModalPricePaise: 2_128_000
  },
  {
    seasonLabel: "2023-24 (Test Fixture)",
    market: "Guntur",
    commodity: "Red Chilli (Dry)",
    variety: "Teja",
    grade: "UNSPECIFIED",
    startWindowDate: "2024-02-15",
    endWindowDate: "2024-07-15",
    startModalPricePaise: 1_826_400,
    endModalPricePaise: 1_836_700
  },
  {
    seasonLabel: "2024-25 (Test Fixture)",
    market: "Guntur",
    commodity: "Red Chilli (Dry)",
    variety: "Teja",
    grade: "UNSPECIFIED",
    startWindowDate: "2025-02-15",
    endWindowDate: "2025-07-15",
    startModalPricePaise: 1_385_000,
    endModalPricePaise: 1_495_800
  }
];
