import { PublicPassportFields } from "@/domain";
import { UserRole } from "@/security/authentication";

export interface SandboxTestAccount {
  userId: string;
  displayNameEn: string;
  displayNameTe: string;
  role: Extract<UserRole, "farmer" | "cold_storage_operator" | "fpo_admin">;
  organizationId: string | null;
  phone?: string;
  identifier: string;
  regionLabel: string;
  summaryEn: string;
  summaryTe: string;
  defaultPassportToken: string | null;
  primaryLotId: string | null;
}

export interface FarmerMovementHistoryItem {
  eventId: string;
  timestampUtc: string;
  eventType:
    | "harvest_opening"
    | "sell"
    | "deposit_storage"
    | "pledge"
    | "withdraw_storage";
  bagDelta: number;
  resultingBalanceLabel: string;
  facilityOrLocation: string;
  notesEn: string;
}

export interface FarmerHistoricalDossier {
  passportToken: string;
  farmerUserId: string;
  growerAlias: string;
  regionLabel: string;
  lotId: string;
  lotAlias: string;
  variety: string;
  cropYear: number;
  bagWeightKg: number;
  bagConservation: {
    startingBags: number;
    soldBags: number;
    storedUnpledgedBags: number;
    pledgedBags: number;
    freeBags: number;
  };
  publicFields: PublicPassportFields;
  dryingHistory: Array<{
    dayNumber: number;
    capturedAtUtc: string;
    trayNetGrams: number;
    estimatedMoisturePct: number;
    meterMoisturePct: number | null;
    ambientTempC: number;
    relativeHumidityPct: number;
    coveredWithTarpaulin: boolean;
    rainExposureLogged: boolean;
    note: string;
  }>;
  movementHistory: FarmerMovementHistoryItem[];
  labCertificateStatus: {
    hasAccreditedLabReport: boolean;
    aflatoxinB1Ppb: number | null;
    aflatoxinTotalPpb: number | null;
    testingLabName: string | null;
    disclaimerEn: string;
  };
  redactedPrivateFields: string[];
  expiresAtUtc: string;
  recordOrigin: "sandbox_farmer_dossier";
}

export const SANDBOX_TEST_ACCOUNTS: SandboxTestAccount[] = [
  {
    userId: "usr-farmer-raju",
    displayNameEn: "Raju (Nallapadu)",
    displayNameTe: "రాజు (నల్లపాడు)",
    role: "farmer",
    organizationId: null,
    phone: "+919848011101",
    identifier: "+919848011101",
    regionLabel: "Nallapadu, Guntur District, AP",
    summaryEn: "60 bags Teja (S17) · 10.1% meter-verified · ₹1.20L cash target · Active Passport",
    summaryTe: "60 బస్తాలు తేజ (S17) · 10.1% తేమ నిర్ధారణ · ₹1.20 లక్షల నగదు అవసరం",
    defaultPassportToken: "MIRCHI-RAJU-TEJA-01",
    primaryLotId: "LOT-GNT-RAJU-TEJA"
  },
  {
    userId: "usr-farmer-lakshmi",
    displayNameEn: "Lakshmi Devi (Piduguralla)",
    displayNameTe: "లక్ష్మీ దేవి (పిడుగురాళ్ళ)",
    role: "farmer",
    organizationId: null,
    phone: "+919848022202",
    identifier: "+919848022202",
    regionLabel: "Piduguralla, Palnadu District, AP",
    summaryEn: "80 bags 334 (Sannam) · Day 7 yard drying (16.4% meter) · Rain cover logged",
    summaryTe: "80 బస్తాలు 334 రకం · 7వ రోజు ఆరబెట్టుట (16.4% తేమ) · వర్షం కవర్ లాగ్",
    defaultPassportToken: "MIRCHI-LAKSHMI-334-02",
    primaryLotId: "LOT-PLN-LAKSHMI-334"
  },
  {
    userId: "usr-farmer-venkat",
    displayNameEn: "Venkat Rao (Sattenapalli)",
    displayNameTe: "వెంకట్ రావు (సత్తెనపల్లి)",
    role: "farmer",
    organizationId: null,
    phone: "+919848033303",
    identifier: "+919848033303",
    regionLabel: "Sattenapalli, Palnadu District, AP",
    summaryEn: "45 bags Byadgi · Stored in WDRA chamber · Lab Aflatoxin test attached",
    summaryTe: "45 బస్తాలు బ్యాడిగి · WDRA కోల్డ్ స్టోరేజ్ నిల్వ · ల్యాబ్ రిపోర్ట్ జతపరచబడింది",
    defaultPassportToken: "MIRCHI-VENKAT-BYADGI-03",
    primaryLotId: "LOT-STP-VENKAT-BYADGI"
  },
  {
    userId: "usr-operator-kiran",
    displayNameEn: "Kiran Cold Storage (Operator)",
    displayNameTe: "కిరణ్ కోల్డ్ స్టోరేజ్ (ఆపరేటర్)",
    role: "cold_storage_operator",
    organizationId: "org-gnt-cold-01",
    identifier: "operator@gunturcold.demo",
    regionLabel: "Koritepadu Cold-Store Belt, Guntur",
    summaryEn: "MFA-verified Operator Console access (authorized lots, weighment, tariff bands)",
    summaryTe: "కోల్డ్ స్టోరేజ్ ఆపరేటర్ కన్సోల్ (అధికారిక లాట్‌లు, అద్దె వివరాలు)",
    defaultPassportToken: null,
    primaryLotId: null
  },
  {
    userId: "usr-fpo-anitha",
    displayNameEn: "Anitha (Palnadu FPO Admin)",
    displayNameTe: "అనిత (పల్నాడు FPO అడ్మిన్)",
    role: "fpo_admin",
    organizationId: "org-palnadu-fpo-01",
    identifier: "fpo.admin@palnadufpo.demo",
    regionLabel: "Palnadu Mirchi Producer Collective, AP",
    summaryEn: "FPO Administrator · Member lot coordination & shared facility review",
    summaryTe: "FPO నిర్వాహకులు · సభ్య రైతుల లాట్‌ల సమన్వయం",
    defaultPassportToken: null,
    primaryLotId: null
  }
];

export const SANDBOX_FARMER_DOSSIERS: FarmerHistoricalDossier[] = [
  {
    passportToken: "MIRCHI-RAJU-TEJA-01",
    farmerUserId: "usr-farmer-raju",
    growerAlias: "Grower Raju · Nallapadu Kallam (Synthetic Sandbox)",
    regionLabel: "Nallapadu Belt, Guntur District, AP",
    lotId: "LOT-GNT-RAJU-TEJA",
    lotAlias: "Guntur Teja (S17) Lot #GNT-01",
    variety: "Teja (S17)",
    cropYear: 2026,
    bagWeightKg: 40,
    bagConservation: {
      startingBags: 60,
      soldBags: 18,
      storedUnpledgedBags: 22,
      pledgedBags: 20,
      freeBags: 0
    },
    publicFields: {
      lotAlias: "Guntur Teja (S17) Lot #GNT-01",
      variety: "Teja",
      cropYear: 2026,
      cropStatus: "new_crop",
      stalkStatus: "with_stalk",
      bagCount: 60,
      recordedDates: [
        "2026-02-10",
        "2026-02-12",
        "2026-02-15",
        "2026-02-17",
        "2026-02-19"
      ],
      dryingMethodSummary:
        "10-day raised polythene-sheet kallam drying + calibrated Delmhorst moisture-meter check (10.1% final)",
      latestMoistureEstimatePct: 10.1,
      latestMeterReadingPct: 10.1,
      evidenceStatus: "fresh_verified",
      missingTests: [
        "No NABL/Spices Board aflatoxin lab certificate uploaded yet (tray weights do not measure mycotoxins)"
      ]
    },
    dryingHistory: [
      {
        dayNumber: 0,
        capturedAtUtc: "2026-02-10T09:00:00Z",
        trayNetGrams: 1000,
        estimatedMoisturePct: 75.0,
        meterMoisturePct: null,
        ambientTempC: 31.5,
        relativeHumidityPct: 54,
        coveredWithTarpaulin: false,
        rainExposureLogged: false,
        note: "Fresh harvest sample weighed cleanly after stem-sort."
      },
      {
        dayNumber: 2,
        capturedAtUtc: "2026-02-12T10:30:00Z",
        trayNetGrams: 700,
        estimatedMoisturePct: 64.3,
        meterMoisturePct: null,
        ambientTempC: 33.0,
        relativeHumidityPct: 48,
        coveredWithTarpaulin: false,
        rainExposureLogged: false,
        note: "Steady mid-day sun turnover across clean tarpaulin."
      },
      {
        dayNumber: 5,
        capturedAtUtc: "2026-02-15T11:00:00Z",
        trayNetGrams: 390,
        estimatedMoisturePct: 35.9,
        meterMoisturePct: null,
        ambientTempC: 33.8,
        relativeHumidityPct: 42,
        coveredWithTarpaulin: true,
        rainExposureLogged: false,
        note: "Evening dew cover deployed at 17:30 IST."
      },
      {
        dayNumber: 7,
        capturedAtUtc: "2026-02-17T14:00:00Z",
        trayNetGrams: 310,
        estimatedMoisturePct: 19.4,
        meterMoisturePct: 18.8,
        ambientTempC: 34.4,
        relativeHumidityPct: 38,
        coveredWithTarpaulin: true,
        rainExposureLogged: false,
        note: "First handheld resistance meter probe taken across 5 bags."
      },
      {
        dayNumber: 10,
        capturedAtUtc: "2026-02-19T15:30:00Z",
        trayNetGrams: 278,
        estimatedMoisturePct: 10.1,
        meterMoisturePct: 10.1,
        ambientTempC: 34.1,
        relativeHumidityPct: 36,
        coveredWithTarpaulin: true,
        rainExposureLogged: false,
        note: "Cleared e-NAM Band-2/3 trade target (<10.5%); bagged in 40 kg gunny sacks."
      }
    ],
    movementHistory: [
      {
        eventId: "mov-raju-01",
        timestampUtc: "2026-02-19T17:00:00Z",
        eventType: "harvest_opening",
        bagDelta: 60,
        resultingBalanceLabel: "60 free / ready",
        facilityOrLocation: "Nallapadu Kallam Yard",
        notesEn: "Initial cured intake logged (2,400 kg total net weight)."
      },
      {
        eventId: "mov-raju-02",
        timestampUtc: "2026-02-22T08:45:00Z",
        eventType: "sell",
        bagDelta: -18,
        resultingBalanceLabel: "18 sold · 42 remaining",
        facilityOrLocation: "Guntur Mirchi Yard Gate #3",
        notesEn: "Partial yard sale to meet immediate fertilizer & harvest labour dues."
      },
      {
        eventId: "mov-raju-03",
        timestampUtc: "2026-02-23T11:15:00Z",
        eventType: "deposit_storage",
        bagDelta: 42,
        resultingBalanceLabel: "42 stored unpledged",
        facilityOrLocation: "Nallapadu Chamber Belt (Unit-A)",
        notesEn: "Deposited 42 bags after weighment verification."
      },
      {
        eventId: "mov-raju-04",
        timestampUtc: "2026-03-02T14:20:00Z",
        eventType: "pledge",
        bagDelta: 20,
        resultingBalanceLabel: "18 sold · 22 unpledged · 20 pledged (60 total conserved)",
        facilityOrLocation: "Chamber Unit-A (Consented Hold)",
        notesEn: "20 bags marked pledged; remaining 22 bags remain unencumbered."
      }
    ],
    labCertificateStatus: {
      hasAccreditedLabReport: false,
      aflatoxinB1Ppb: null,
      aflatoxinTotalPpb: null,
      testingLabName: null,
      disclaimerEn:
        "No Spices Board / NABL laboratory certificate uploaded yet. Drying history confirms low moisture (~10.1%), NOT aflatoxin absence."
    },
    redactedPrivateFields: [
      "Verified mobile phone number",
      "Household cash & debt obligations",
      "Private loan terms, bank account, and residential GPS coordinates"
    ],
    expiresAtUtc: "2028-01-01T00:00:00.000Z",
    recordOrigin: "sandbox_farmer_dossier"
  },
  {
    passportToken: "MIRCHI-LAKSHMI-334-02",
    farmerUserId: "usr-farmer-lakshmi",
    growerAlias: "Grower Lakshmi Devi · Piduguralla (Synthetic Sandbox)",
    regionLabel: "Piduguralla, Palnadu District, AP",
    lotId: "LOT-PLN-LAKSHMI-334",
    lotAlias: "Palnadu 334 (Sannam) Lot #PLN-02",
    variety: "334",
    cropYear: 2026,
    bagWeightKg: 45,
    bagConservation: {
      startingBags: 80,
      soldBags: 0,
      storedUnpledgedBags: 0,
      pledgedBags: 0,
      freeBags: 80
    },
    publicFields: {
      lotAlias: "Palnadu 334 (Sannam) Lot #PLN-02",
      variety: "334",
      cropYear: 2026,
      cropStatus: "new_crop",
      stalkStatus: "with_stalk",
      bagCount: 80,
      recordedDates: ["2026-03-04", "2026-03-06", "2026-03-08", "2026-03-11"],
      dryingMethodSummary:
        "Active Kallam drying Batch Day 7; tarpaulin protection logged during 2.4 mm afternoon shower on Day 4",
      latestMoistureEstimatePct: 15.8,
      latestMeterReadingPct: 16.4,
      evidenceStatus: "caution_pending_meter",
      missingTests: [
        "Lot still curing (16.4% > 12.0% safe trade ceiling); do not seal in cold storage until meter reads <= 10.5%.",
        "No laboratory aflatoxin assay attached."
      ]
    },
    dryingHistory: [
      {
        dayNumber: 0,
        capturedAtUtc: "2026-03-04T08:30:00Z",
        trayNetGrams: 1000,
        estimatedMoisturePct: 74.2,
        meterMoisturePct: null,
        ambientTempC: 32.0,
        relativeHumidityPct: 58,
        coveredWithTarpaulin: false,
        rainExposureLogged: false,
        note: "Initial Palnadu first-picking spread across drying floor."
      },
      {
        dayNumber: 2,
        capturedAtUtc: "2026-03-06T12:15:00Z",
        trayNetGrams: 640,
        estimatedMoisturePct: 59.7,
        meterMoisturePct: null,
        ambientTempC: 34.1,
        relativeHumidityPct: 52,
        coveredWithTarpaulin: false,
        rainExposureLogged: false,
        note: "Normal moisture drop under clear dry breeze."
      },
      {
        dayNumber: 4,
        capturedAtUtc: "2026-03-08T15:10:00Z",
        trayNetGrams: 465,
        estimatedMoisturePct: 44.5,
        meterMoisturePct: null,
        ambientTempC: 29.4,
        relativeHumidityPct: 78,
        coveredWithTarpaulin: true,
        rainExposureLogged: true,
        note: "Covered 25 min prior to scattered shower; brief edge dampness aired next morning."
      },
      {
        dayNumber: 7,
        capturedAtUtc: "2026-03-11T13:45:00Z",
        trayNetGrams: 308,
        estimatedMoisturePct: 15.8,
        meterMoisturePct: 16.4,
        ambientTempC: 35.0,
        relativeHumidityPct: 40,
        coveredWithTarpaulin: false,
        rainExposureLogged: false,
        note: "Still 4–5 points above storage target; continuing sunny drying for 2–3 days."
      }
    ],
    movementHistory: [
      {
        eventId: "mov-lakshmi-01",
        timestampUtc: "2026-03-04T08:30:00Z",
        eventType: "harvest_opening",
        bagDelta: 80,
        resultingBalanceLabel: "80 on drying kallam (curing)",
        facilityOrLocation: "Piduguralla Farm Kallam",
        notesEn: "80 projected sacks (45 kg band) undergoing active sun-drying."
      }
    ],
    labCertificateStatus: {
      hasAccreditedLabReport: false,
      aflatoxinB1Ppb: null,
      aflatoxinTotalPpb: null,
      testingLabName: null,
      disclaimerEn:
        "Lot is flagged CAUTION (16.4% moisture + prior Day-4 humidity spike). Re-test after curing completes."
    },
    redactedPrivateFields: [
      "Verified mobile phone number",
      "Working-capital credit & cash obligations",
      "Exact farm survey coordinates & personal buyer negotiations"
    ],
    expiresAtUtc: "2028-01-01T00:00:00.000Z",
    recordOrigin: "sandbox_farmer_dossier"
  },
  {
    passportToken: "MIRCHI-VENKAT-BYADGI-03",
    farmerUserId: "usr-farmer-venkat",
    growerAlias: "Grower Venkat Rao · Sattenapalli (Synthetic Sandbox)",
    regionLabel: "Sattenapalli Belt, Palnadu District, AP",
    lotId: "LOT-STP-VENKAT-BYADGI",
    lotAlias: "Sattenapalli Byadgi High-ASTA Lot #STP-03",
    variety: "Byadgi",
    cropYear: 2026,
    bagWeightKg: 40,
    bagConservation: {
      startingBags: 45,
      soldBags: 5,
      storedUnpledgedBags: 40,
      pledgedBags: 0,
      freeBags: 0
    },
    publicFields: {
      lotAlias: "Sattenapalli Byadgi High-ASTA Lot #STP-03",
      variety: "Byadgi",
      cropYear: 2026,
      cropStatus: "stored_stock",
      stalkStatus: "without_stalk",
      bagCount: 45,
      recordedDates: ["2026-01-24", "2026-01-28", "2026-02-01", "2026-02-03"],
      dryingMethodSummary:
        "Completed sun-drying + stemless sorting (10.6% meter-verified) + Spices Board regional lab test",
      latestMoistureEstimatePct: 10.4,
      latestMeterReadingPct: 10.6,
      evidenceStatus: "fresh_verified",
      missingTests: []
    },
    dryingHistory: [
      {
        dayNumber: 0,
        capturedAtUtc: "2026-01-24T09:15:00Z",
        trayNetGrams: 1000,
        estimatedMoisturePct: 73.5,
        meterMoisturePct: null,
        ambientTempC: 30.8,
        relativeHumidityPct: 50,
        coveredWithTarpaulin: false,
        rainExposureLogged: false,
        note: "Deep-crimson Byadgi pods harvested cleanly."
      },
      {
        dayNumber: 4,
        capturedAtUtc: "2026-01-28T11:30:00Z",
        trayNetGrams: 430,
        estimatedMoisturePct: 38.4,
        meterMoisturePct: null,
        ambientTempC: 32.4,
        relativeHumidityPct: 41,
        coveredWithTarpaulin: true,
        rainExposureLogged: false,
        note: "Protected nightly under breathable canvas."
      },
      {
        dayNumber: 8,
        capturedAtUtc: "2026-02-01T14:20:00Z",
        trayNetGrams: 294,
        estimatedMoisturePct: 10.9,
        meterMoisturePct: 11.1,
        ambientTempC: 33.1,
        relativeHumidityPct: 39,
        coveredWithTarpaulin: false,
        rainExposureLogged: false,
        note: "Stemless grading completed prior to final meter verify."
      },
      {
        dayNumber: 10,
        capturedAtUtc: "2026-02-03T15:00:00Z",
        trayNetGrams: 290,
        estimatedMoisturePct: 10.4,
        meterMoisturePct: 10.6,
        ambientTempC: 33.5,
        relativeHumidityPct: 37,
        coveredWithTarpaulin: true,
        rainExposureLogged: false,
        note: "Lab sample drawn simultaneously for Aflatoxin + ASTA colour check."
      }
    ],
    movementHistory: [
      {
        eventId: "mov-venkat-01",
        timestampUtc: "2026-02-03T16:30:00Z",
        eventType: "harvest_opening",
        bagDelta: 45,
        resultingBalanceLabel: "45 cured stemless bags",
        facilityOrLocation: "Sattenapalli Grading Yard",
        notesEn: "45 sacks x 40 kg stemless Byadgi passed pre-storage inspection."
      },
      {
        eventId: "mov-venkat-02",
        timestampUtc: "2026-02-06T10:00:00Z",
        eventType: "sell",
        bagDelta: -5,
        resultingBalanceLabel: "5 sold · 40 stored unpledged",
        facilityOrLocation: "Guntur Direct Oleoresin Buyer",
        notesEn: "5 sample bags sold directly after ASTA lab assay."
      },
      {
        eventId: "mov-venkat-03",
        timestampUtc: "2026-02-07T09:30:00Z",
        eventType: "deposit_storage",
        bagDelta: 40,
        resultingBalanceLabel: "40 stored unpledged (WDRA Chamber)",
        facilityOrLocation: "Guntur Koritepadu WDRA Chamber (Sandbox)",
        notesEn: "Deposited 40 unencumbered sacks at 4°C controlled humidity."
      }
    ],
    labCertificateStatus: {
      hasAccreditedLabReport: true,
      aflatoxinB1Ppb: 2.8,
      aflatoxinTotalPpb: 4.9,
      testingLabName: "Sandbox Lab Fixture (Ref: Spices Board Regional Lab Standards)",
      disclaimerEn:
        "Synthetic lab illustration matching Spices Board export threshold (B1 <= 5.0 ppb, Total <= 10.0 ppb)."
    },
    redactedPrivateFields: [
      "Verified mobile phone number",
      "Private floor price & working-capital ledger",
      "Real household address & commission agent contract details"
    ],
    expiresAtUtc: "2028-01-01T00:00:00.000Z",
    recordOrigin: "sandbox_farmer_dossier"
  },
  {
    passportToken: "MIRCHI-SRINIVAS-S4-04",
    farmerUserId: "usr-farmer-srinivas",
    growerAlias: "Grower Srinivas · Koritepadu (Synthetic Sandbox)",
    regionLabel: "Koritepadu Belt, Guntur District, AP",
    lotId: "LOT-GNT-SRINIVAS-S4",
    lotAlias: "Guntur Sannam (S4) Lot #KRT-04",
    variety: "Guntur Sannam (S4)",
    cropYear: 2026,
    bagWeightKg: 45,
    bagConservation: {
      startingBags: 70,
      soldBags: 35,
      storedUnpledgedBags: 20,
      pledgedBags: 15,
      freeBags: 0
    },
    publicFields: {
      lotAlias: "Guntur Sannam (S4) Lot #KRT-04",
      variety: "Guntur Sannam",
      cropYear: 2026,
      cropStatus: "stored_stock",
      stalkStatus: "with_stalk",
      bagCount: 70,
      recordedDates: ["2026-01-18", "2026-01-22", "2026-01-27"],
      dryingMethodSummary:
        "Completed GI-belt yard curing (9.9% meter-verified) + cold-store mid-season withdrawal",
      latestMoistureEstimatePct: 10.0,
      latestMeterReadingPct: 9.9,
      evidenceStatus: "fresh_verified",
      missingTests: [
        "No NABL/Spices Board aflatoxin lab certificate uploaded for this lot."
      ]
    },
    dryingHistory: [
      {
        dayNumber: 0,
        capturedAtUtc: "2026-01-18T09:00:00Z",
        trayNetGrams: 1000,
        estimatedMoisturePct: 74.8,
        meterMoisturePct: null,
        ambientTempC: 30.2,
        relativeHumidityPct: 51,
        coveredWithTarpaulin: false,
        rainExposureLogged: false,
        note: "First-flush Guntur Sannam S4 harvest."
      },
      {
        dayNumber: 5,
        capturedAtUtc: "2026-01-22T14:00:00Z",
        trayNetGrams: 372,
        estimatedMoisturePct: 32.3,
        meterMoisturePct: null,
        ambientTempC: 32.1,
        relativeHumidityPct: 44,
        coveredWithTarpaulin: true,
        rainExposureLogged: false,
        note: "Turned twice daily; zero rain intrusion."
      },
      {
        dayNumber: 9,
        capturedAtUtc: "2026-01-27T15:10:00Z",
        trayNetGrams: 279,
        estimatedMoisturePct: 10.0,
        meterMoisturePct: 9.9,
        ambientTempC: 33.0,
        relativeHumidityPct: 38,
        coveredWithTarpaulin: true,
        rainExposureLogged: false,
        note: "Met Spices Board <=10.0% storage benchmark cleanly."
      }
    ],
    movementHistory: [
      {
        eventId: "mov-srinivas-01",
        timestampUtc: "2026-01-28T10:00:00Z",
        eventType: "harvest_opening",
        bagDelta: 70,
        resultingBalanceLabel: "70 cured sacks",
        facilityOrLocation: "Koritepadu Farm",
        notesEn: "70 sacks x 45 kg cured."
      },
      {
        eventId: "mov-srinivas-02",
        timestampUtc: "2026-02-04T11:30:00Z",
        eventType: "deposit_storage",
        bagDelta: 70,
        resultingBalanceLabel: "70 stored unpledged",
        facilityOrLocation: "Guntur Koritepadu Cold Store",
        notesEn: "Full season deposit (45 kg bag band)."
      },
      {
        eventId: "mov-srinivas-03",
        timestampUtc: "2026-02-18T12:00:00Z",
        eventType: "pledge",
        bagDelta: 15,
        resultingBalanceLabel: "55 unpledged · 15 pledged",
        facilityOrLocation: "Chamber #B2",
        notesEn: "15 bags pledged for farm-input settlement."
      },
      {
        eventId: "mov-srinivas-04",
        timestampUtc: "2026-04-12T09:15:00Z",
        eventType: "sell",
        bagDelta: -35,
        resultingBalanceLabel: "35 sold · 20 unpledged · 15 pledged (70 total conserved)",
        facilityOrLocation: "Guntur AMC Auction Hall",
        notesEn: "Released 35 unpledged sacks into mid-season firmer Teja/Sannam demand."
      }
    ],
    labCertificateStatus: {
      hasAccreditedLabReport: false,
      aflatoxinB1Ppb: null,
      aflatoxinTotalPpb: null,
      testingLabName: null,
      disclaimerEn:
        "No laboratory aflatoxin assay uploaded yet; physical moisture verified at 9.9% before cold storage."
    },
    redactedPrivateFields: [
      "Farmer mobile & Aadhaar/bank identifiers",
      "Commission agent settlement invoices & private loan rate"
    ],
    expiresAtUtc: "2028-01-01T00:00:00.000Z",
    recordOrigin: "sandbox_farmer_dossier"
  }
];

export function findSandboxTestAccount(userId: string): SandboxTestAccount | null {
  return SANDBOX_TEST_ACCOUNTS.find((acc) => acc.userId === userId) ?? null;
}

export function isSandboxTestPhone(normalizedPhone: string): boolean {
  return SANDBOX_TEST_ACCOUNTS.some((acc) => acc.phone === normalizedPhone);
}

export function resolveSandboxFarmerDossier(rawTokenOrUrl: string): FarmerHistoricalDossier | null {
  let candidate = rawTokenOrUrl.trim();
  if (!candidate) return null;

  // Support scanning full QR URLs like https://mirchiiq.amplify.app/p/MIRCHI-RAJU-TEJA-01
  try {
    if (candidate.includes("://") || candidate.startsWith("/")) {
      const parsed = candidate.startsWith("/")
        ? new URL(candidate, "https://mirchiiq.local")
        : new URL(candidate);
      const segments = parsed.pathname.split("/").filter(Boolean);
      const pIdx = segments.indexOf("p");
      if (pIdx >= 0 && segments[pIdx + 1]) {
        candidate = segments[pIdx + 1];
      } else if (segments.length > 0) {
        candidate = segments[segments.length - 1];
      }
    }
  } catch {
    // Keep candidate string as-is
  }

  return (
    SANDBOX_FARMER_DOSSIERS.find(
      (d) => d.passportToken.toUpperCase() === candidate.toUpperCase()
    ) ?? null
  );
}
