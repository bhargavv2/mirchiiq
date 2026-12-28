/**
 * Researched Guntur Mirchi Yard (AMC), Spices Board India, NCCD, and WDRA reference knowledge base.
 * Clearly separates published regulatory thresholds and market-structure fee bands from synthetic demo rows.
 */

export interface VarietyQualityBenchmark {
  varietyId: string;
  canonicalName: string;
  marketAlias: string;
  teluguName: string;
  shuMin: number;
  shuMax: number;
  astaMin: number;
  astaMax: number;
  tradeMoistureMaxPct: number;
  spicesBoardTargetMoisturePct: number;
  primaryUseEn: string;
  primaryUseTe: string;
  source: string;
}

export interface MandiDeductionItem {
  id: string;
  feeNameEn: string;
  feeNameTe: string;
  typicalRange: string;
  payerSide: string;
  notesEn: string;
  source: string;
}

export interface ColdStorageCorridorBenchmark {
  corridorId: string;
  corridorName: string;
  teluguName: string;
  seasonRentPerBagRangeInr: string;
  monthlyQtlRateRangeInr: string;
  typicalBagBandKg: string;
  expectedShrinkageRangePct: string;
  peakArrivalMonths: string;
  wdraStatusNote: string;
  verificationTag: "researched_benchmark" | "nccd_published_ref";
}

export interface QualitySafetyStandard {
  authority: string;
  parameter: string;
  limitText: string;
  appliesTo: string;
  disclaimerEn: string;
}

export interface WdraFinancingReference {
  institutionOrScheme: string;
  ltvRange: string;
  typicalInterestBand: string;
  subventionNote: string;
  requirement: string;
  sourceUrl: string;
}

export const GUNTUR_VARIETY_BENCHMARKS: VarietyQualityBenchmark[] = [
  {
    varietyId: "V001",
    canonicalName: "Teja",
    marketAlias: "S17",
    teluguName: "తేజ (S17)",
    shuMin: 75_000,
    shuMax: 110_000,
    astaMin: 50,
    astaMax: 80,
    tradeMoistureMaxPct: 12.0,
    spicesBoardTargetMoisturePct: 10.0,
    primaryUseEn: "High-pungency domestic spice blends, oleoresin extraction, and SE Asia / export contracts.",
    primaryUseTe: "అధిక కారం మసాలా పౌడర్లు, ఒలియోరెసిన్ ఎక్స్‌ట్రాక్షన్ మరియు ఎగుమతి కాంట్రాక్టులు.",
    source: "Spices Board India & Guntur Mirchi Yard Trade Specs"
  },
  {
    varietyId: "V002",
    canonicalName: "Guntur Sannam",
    marketAlias: "S4 / GI",
    teluguName: "గుంటూరు సన్నం (S4)",
    shuMin: 20_000,
    shuMax: 45_000,
    astaMin: 50,
    astaMax: 110,
    tradeMoistureMaxPct: 12.0,
    spicesBoardTargetMoisturePct: 10.0,
    primaryUseEn: "GI-recognized Guntur whole dry chilli & balanced-pungency culinary chilli powder.",
    primaryUseTe: "GI గుర్తింపు పొందిన గుంటూరు ఎండు మిర్చి మరియు సమతుల్య కారం పౌడర్.",
    source: "Spices Board India / GI Registry"
  },
  {
    varietyId: "V003",
    canonicalName: "334",
    marketAlias: "Sannam-334",
    teluguName: "334 (సన్నం రకం)",
    shuMin: 20_000,
    shuMax: 45_000,
    astaMin: 50,
    astaMax: 110,
    tradeMoistureMaxPct: 12.0,
    spicesBoardTargetMoisturePct: 10.0,
    primaryUseEn: "High-volume domestic wholesale staple traded widely across Guntur & Khammam yards.",
    primaryUseTe: "దేశీయ హోల్‌సేల్ మార్కెట్లలో విస్తృతంగా అమ్ముడయ్యే ప్రధాన రకం.",
    source: "Guntur Agricultural Market Committee (AMC) Trade Practice"
  },
  {
    varietyId: "V004",
    canonicalName: "341",
    marketAlias: "US 341 / LCA-341",
    teluguName: "341 రకం",
    shuMin: 20_000,
    shuMax: 45_000,
    astaMin: 50,
    astaMax: 110,
    tradeMoistureMaxPct: 12.0,
    spicesBoardTargetMoisturePct: 10.0,
    primaryUseEn: "Regional Palnadu/Guntur medium-heat and colour-bridge trading variety.",
    primaryUseTe: "పల్నాడు, గుంటూరు ప్రాంతాల్లో మధ్యస్థ కారం మరియు మంచి రంగు కోసం పండించే రకం.",
    source: "ANGRAU Lam Farm / Guntur Market Traders"
  },
  {
    varietyId: "V005",
    canonicalName: "Byadgi",
    marketAlias: "Kaddi / Dabbi / 5531",
    teluguName: "బ్యాడిగి",
    shuMin: 8_000,
    shuMax: 15_000,
    astaMin: 140,
    astaMax: 190,
    tradeMoistureMaxPct: 11.5,
    spicesBoardTargetMoisturePct: 10.0,
    primaryUseEn: "Low-pungency, deep-crimson paprika colour and high-ASTA oleoresin colour extraction.",
    primaryUseTe: "తక్కువ కారం, గాఢమైన ఎరుపు రంగు మరియు ఒలియోరెసిన్ రంగు కోసం ఉపయోగపడే రకం.",
    source: "Spices Board India Quality Reference"
  }
];

export const GUNTUR_MANDI_DEDUCTIONS: MandiDeductionItem[] = [
  {
    id: "adat-commission",
    feeNameEn: "Commission Agent Fee (Adat)",
    feeNameTe: "కమీషన్ ఏజెంట్ రుసుము",
    typicalRange: "1.0% – 2.0% of gross value",
    payerSide: "Deducted from grower settlement receipt",
    notesEn: "Verify exact % plus applicable GST on Tak-patti before confirming auction lot.",
    source: "Guntur Mirchi Yard (AMC) Standard Settlement Structure"
  },
  {
    id: "hamali-stitching",
    feeNameEn: "Hamali, Stacking & Bag Stitching",
    feeNameTe: "హమాలీ, లోడింగ్ & కుట్టు ఖర్చు",
    typicalRange: "₹20 – ₹30 / bag (~₹45 – ₹70 / qtl)",
    payerSide: "Per-bag handling at yard weighbridge",
    notesEn: "Applies to 40–50 kg jute gunny sacks unloaded, weighed, and restacked in yard.",
    source: "Guntur AMC Yard Labour Tariff Pattern"
  },
  {
    id: "tulai-weighing",
    feeNameEn: "Weighment Fee (Tulai)",
    feeNameTe: "తూకం రుసుము",
    typicalRange: "₹5 – ₹15 / quintal",
    payerSide: "Electronic weighbridge / licensed kata",
    notesEn: "Keep printed weighbridge slip per lot; subtract jute sack tare before quintal billing.",
    source: "AP Agricultural Market Rules"
  },
  {
    id: "apmc-cess",
    feeNameEn: "APMC Market Fee / Cess",
    feeNameTe: "మార్కెట్ కమిటీ సెస్",
    typicalRange: "~1.0% of traded value",
    payerSide: "Buyer/Agent statutory remittance (confirm Tak-patti line)",
    notesEn: "Mandatory AMC yard cess on notified red chilli arrivals inside market yard limits.",
    source: "Andhra Pradesh Agricultural Market Committee (AMC)"
  },
  {
    id: "moisture-cut",
    feeNameEn: "Excess Moisture / Broken Pod Cut",
    feeNameTe: "అధిక తేమ / తరుగు కోత",
    typicalRange: "Lot-by-lot above 12.0% moisture",
    payerSide: "Negotiated discount at auction bid",
    notesEn: "Keeping lots below 11%–12% before arrival avoids heavy subjective moisture cuts.",
    source: "e-NAM Dry Chilli Assaying Parameters"
  }
];

export const GUNTUR_COLD_STORAGE_BENCHMARKS: ColdStorageCorridorBenchmark[] = [
  {
    corridorId: "COR-GNT-MIRCHI-YARD",
    corridorName: "Guntur Mirchi Yard & Koritepadu Belt",
    teluguName: "గుంటూరు మిర్చి యార్డు & కొరిటెపాడు బెల్ట్",
    seasonRentPerBagRangeInr: "₹150 – ₹190+ / bag (Season)",
    monthlyQtlRateRangeInr: "₹120 – ₹160 / quintal / month",
    typicalBagBandKg: "40 – 45 kg jute sack",
    expectedShrinkageRangePct: "3.0% – 6.0% (6–9 mo hold)",
    peakArrivalMonths: "Feb – May (180–240 day hold)",
    wdraStatusNote: "Select chambers WDRA-registered for e-NWR; always verify registration ID physically.",
    verificationTag: "researched_benchmark"
  },
  {
    corridorId: "COR-GNT-NALLAPADU",
    corridorName: "Nallapadu & Perecherla Cold-Store Cluster",
    teluguName: "నల్లపాడు & పేరేచర్ల శీతల గిడ్డంగులు",
    seasonRentPerBagRangeInr: "₹150 – ₹185 / bag (Season)",
    monthlyQtlRateRangeInr: "₹125 – ₹155 / quintal / month",
    typicalBagBandKg: "40 – 45 kg jute sack",
    expectedShrinkageRangePct: "3.5% – 5.5% (6–9 mo hold)",
    peakArrivalMonths: "Feb – May",
    wdraStatusNote: "Proximity to Guntur AMC reduces intra-district re-transport on withdrawal.",
    verificationTag: "researched_benchmark"
  },
  {
    corridorId: "COR-PLN-PIDUGURALLA",
    corridorName: "Palnadu Corridor (Sattenapalli – Piduguralla)",
    teluguName: "పల్నాడు కారిడార్ (సత్తెనపల్లి – పిడుగురాళ్ళ)",
    seasonRentPerBagRangeInr: "₹145 – ₹180 / bag (Season)",
    monthlyQtlRateRangeInr: "₹120 – ₹150 / quintal / month",
    typicalBagBandKg: "40 – 45 kg jute sack",
    expectedShrinkageRangePct: "3.0% – 5.5% (6–9 mo hold)",
    peakArrivalMonths: "Jan – Apr",
    wdraStatusNote: "Check insurance & loading charges separately before comparing against yard chambers.",
    verificationTag: "researched_benchmark"
  },
  {
    corridorId: "COR-PRK-NCCD-BASELINE",
    corridorName: "NCCD FY2025 Published National Reference",
    teluguName: "NCCD 2025 జాతీయ ప్రామాణిక సూచన",
    seasonRentPerBagRangeInr: "₹130 / bag (FY2025 ref.)",
    monthlyQtlRateRangeInr: "₹2.60 – ₹2.90 / kg equivalent",
    typicalBagBandKg: "45 – 50 kg sack (bundled services)",
    expectedShrinkageRangePct: "Weight loss depends on entry moisture",
    peakArrivalMonths: "Full post-harvest season",
    wdraStatusNote: "Published NCCD baseline — actual Guntur chamber tariffs vary by season load and diesel/power tariff.",
    verificationTag: "nccd_published_ref"
  }
];

export const SPICES_BOARD_QUALITY_THRESHOLDS: QualitySafetyStandard[] = [
  {
    authority: "Spices Board India",
    parameter: "Safe Cold-Storage Moisture",
    limitText: "<= 10.0% (wet-basis)",
    appliesTo: "Pre-storage chamber entry",
    disclaimerEn: "Measured using calibrated resistance/capacitance moisture meter; tray estimates are advisory only."
  },
  {
    authority: "e-NAM / DMI India",
    parameter: "Domestic Dry Chilli Moisture Bands",
    limitText: "Band 1 <= 10.0% | Band 2 <= 10.5% | Band 3 <= 11.0% (Trade max ~12.0%)",
    appliesTo: "Domestic mandi auction grading",
    disclaimerEn: "Moisture above 12.0% increases fungal and spoilage risk."
  },
  {
    authority: "FSSAI / Codex / Export Buyers",
    parameter: "Aflatoxin Ceiling (B1 & Total)",
    limitText: "Aflatoxin B1 <= 5.0 ppb | Total Aflatoxin <= 5.0–10.0 ppb",
    appliesTo: "Accredited laboratory HPLC/ELISA assay",
    disclaimerEn: "No camera, QR scan, or tray weighing detects aflatoxin. Requires NABL/Spices Board lab test."
  },
  {
    authority: "Spices Board Regional Lab (Guntur)",
    parameter: "Sudan I–IV Adulterant Screen",
    limitText: "Zero tolerance (Not Detected)",
    appliesTo: "Export & branded buyer lots",
    disclaimerEn: "Only certified laboratory testing confirms absence of synthetic dyes."
  }
];

export const WDRA_FINANCING_TERMS: WdraFinancingReference[] = [
  {
    institutionOrScheme: "Public Sector Banks against e-NWR (SBI / Canara / IOB)",
    ltvRange: "70% – 75% of warehouse-assessed value",
    typicalInterestBand: "8.5% – 11.5% p.a. (base) | up to ~7% p.a. eligible KCC subvention",
    subventionNote: "Prompt-repayment subvention depends on valid Kisan Credit Card & statutory limits.",
    requirement: "Strictly requires a WDRA-registered cold storage issuing NeRL e-NWR.",
    sourceUrl: "https://wdra.gov.in/"
  },
  {
    institutionOrScheme: "Unregistered Local Cold Storage Pledge / Private Advance",
    ltvRange: "Variable / Operator-specific",
    typicalInterestBand: "12% – 18%+ p.a. (non-bank)",
    subventionNote: "No sovereign KCC interest subvention applies without WDRA e-NWR.",
    requirement: "Verify written interest rate, margin-call trigger, and withdrawal charges in HoldTheHeat before holding stock.",
    sourceUrl: "https://www.nerlindia.com/"
  }
];
