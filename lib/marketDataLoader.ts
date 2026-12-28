import fs from "fs";
import path from "path";
import type { ChilliLocationHub, ChilliVarietySpec, RawMarketCsvRow } from "@/domain";

function parseSimpleCsv(csvText: string): Array<Record<string, string>> {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.trim());
  const rows: Array<Record<string, string>> = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = lines[i].split(",").map((c) => c.trim());
    const rec: Record<string, string> = {};
    headers.forEach((h, idx) => {
      rec[h] = cols[idx] ?? "";
    });
    rows.push(rec);
  }
  return rows;
}

const processedCsvCache = new Map<string, Array<Record<string, string>> | null>();

function tryReadProcessedCsv(filename: string): Array<Record<string, string>> | null {
  if (processedCsvCache.has(filename)) {
    return processedCsvCache.get(filename) ?? null;
  }
  try {
    const full = path.join(process.cwd(), "datasets", "processed", filename);
    if (!fs.existsSync(full)) {
      processedCsvCache.set(filename, null);
      return null;
    }
    const raw = fs.readFileSync(full, "utf8");
    const parsed = parseSimpleCsv(raw);
    processedCsvCache.set(filename, parsed);
    return parsed;
  } catch {
    processedCsvCache.set(filename, null);
    return null;
  }
}

export const CHILLI_LOCATION_HUBS_FALLBACK: ChilliLocationHub[] = [
  {
    locationId: "LOC-GNT-01",
    district: "Guntur",
    mandalOrMarket: "Guntur Mirchi Yard (AMC)",
    lat: 16.299,
    lon: 80.4365,
    regionType: "market_yard"
  },
  {
    locationId: "LOC-GNT-02",
    district: "Guntur",
    mandalOrMarket: "Tenali",
    lat: 16.2428,
    lon: 80.64,
    regionType: "market_town"
  },
  {
    locationId: "LOC-PLN-01",
    district: "Palnadu",
    mandalOrMarket: "Piduguralla",
    lat: 16.4754,
    lon: 79.8878,
    regionType: "chilli_belt"
  },
  {
    locationId: "LOC-PLN-02",
    district: "Palnadu",
    mandalOrMarket: "Chilakaluripet",
    lat: 16.0892,
    lon: 80.1672,
    regionType: "chilli_belt"
  },
  {
    locationId: "LOC-PLN-03",
    district: "Palnadu",
    mandalOrMarket: "Narasaraopet",
    lat: 16.2348,
    lon: 80.049,
    regionType: "chilli_belt"
  },
  {
    locationId: "LOC-PLN-04",
    district: "Palnadu",
    mandalOrMarket: "Sattenapalle",
    lat: 16.3962,
    lon: 80.1514,
    regionType: "chilli_belt"
  },
  {
    locationId: "LOC-PLN-05",
    district: "Palnadu",
    mandalOrMarket: "Vinukonda",
    lat: 16.0518,
    lon: 79.7402,
    regionType: "chilli_belt"
  },
  {
    locationId: "LOC-PLN-06",
    district: "Palnadu",
    mandalOrMarket: "Macherla",
    lat: 16.4765,
    lon: 79.4394,
    regionType: "chilli_belt"
  },
  {
    locationId: "LOC-KHM-01",
    district: "Khammam",
    mandalOrMarket: "Khammam Chilli Yard",
    lat: 17.2473,
    lon: 80.1514,
    regionType: "market_yard"
  },
  {
    locationId: "LOC-WGL-01",
    district: "Warangal",
    mandalOrMarket: "Enumamula Market (Warangal)",
    lat: 17.9689,
    lon: 79.6194,
    regionType: "market_yard"
  },
  {
    locationId: "LOC-BYD-01",
    district: "Haveri",
    mandalOrMarket: "Byadgi Chilli Market",
    lat: 14.6775,
    lon: 75.4858,
    regionType: "market_yard"
  }
];

export function loadLocationHubs(): ChilliLocationHub[] {
  const rows = tryReadProcessedCsv("village_locations.csv");
  if (!rows || rows.length === 0) return CHILLI_LOCATION_HUBS_FALLBACK;
  const fromCsv: ChilliLocationHub[] = rows
    .map((r) => ({
      locationId: r.location_id,
      district: r.district,
      mandalOrMarket: r.mandal_or_market,
      lat: Number(r.latitude),
      lon: Number(r.longitude),
      regionType: r.region_type
    }))
    .filter((l) => Boolean(l.locationId) && Number.isFinite(l.lat) && Number.isFinite(l.lon));
  // Merge Telangana & Karnataka major hubs if missing from AP CSV
  const ids = new Set(fromCsv.map((l) => l.locationId));
  for (const extra of CHILLI_LOCATION_HUBS_FALLBACK) {
    if (!ids.has(extra.locationId)) fromCsv.push(extra);
  }
  return fromCsv;
}

export function loadChilliVarieties(): ChilliVarietySpec[] {
  const rows = tryReadProcessedCsv("chilli_varieties.csv");
  if (!rows || rows.length === 0) {
    return [
      {
        varietyId: "V001",
        canonicalName: "Teja",
        teluguName: "తేజ",
        marketAlias: "S17",
        typicalUse: "High pungency export & domestic spice",
        source: "Spices Board / Guntur traders",
        verificationStatus: "provisional_alias_verify_with_traders"
      },
      {
        varietyId: "V002",
        canonicalName: "Guntur Sannam",
        teluguName: "గుంటూరు సన్నం",
        marketAlias: "S4",
        typicalUse: "Whole dry chilli & powder",
        source: "Spices Board / Guntur traders",
        verificationStatus: "provisional_alias_verify_with_traders"
      },
      {
        varietyId: "V003",
        canonicalName: "334",
        teluguName: "334 రకం",
        marketAlias: "Sannam",
        typicalUse: "Domestic colour & medium pungency",
        source: "Guntur market traders",
        verificationStatus: "provisional_alias_verify_with_traders"
      },
      {
        varietyId: "V004",
        canonicalName: "341",
        teluguName: "341 రకం",
        marketAlias: "US 341",
        typicalUse: "Regional Guntur hybrid variety",
        source: "Guntur market traders",
        verificationStatus: "provisional_alias_verify_with_traders"
      },
      {
        varietyId: "V005",
        canonicalName: "Byadgi",
        teluguName: "బ్యాడిగి",
        marketAlias: "Byadagi",
        typicalUse: "High colour oleoresin & mild pungency",
        source: "Spices Board / traders",
        verificationStatus: "provisional_alias_verify_with_traders"
      },
      {
        varietyId: "V006",
        canonicalName: "273",
        teluguName: "273 రకం",
        marketAlias: "273",
        typicalUse: "Regional dry chilli variety",
        source: "Guntur market traders",
        verificationStatus: "provisional_alias_verify_with_traders"
      },
      {
        varietyId: "V007",
        canonicalName: "355",
        teluguName: "355 రకం",
        marketAlias: "355",
        typicalUse: "Regional dry chilli variety",
        source: "Guntur market traders",
        verificationStatus: "provisional_alias_verify_with_traders"
      },
      {
        varietyId: "V008",
        canonicalName: "No. 5",
        teluguName: "నెం. 5",
        marketAlias: "Number 5",
        typicalUse: "Regional dry chilli variety",
        source: "Guntur market traders",
        verificationStatus: "provisional_alias_verify_with_traders"
      }
    ];
  }
  return rows.map((r) => ({
    varietyId: r.variety_id,
    canonicalName: r.canonical_name,
    teluguName: r.telugu_name,
    marketAlias: r.market_alias,
    typicalUse: r.typical_use,
    source: r.source,
    verificationStatus: r.verification_status
  }));
}

export function loadOfficialHistoricalMarketRows(): RawMarketCsvRow[] {
  const rows = tryReadProcessedCsv("historical_market_prices.csv");
  if (!rows || rows.length === 0) {
    return [
      {
        source: "PJTAU Chilli Outlook February 2025 p.3",
        market: "Guntur",
        commodity: "Red Chilli (Dry)",
        variety: "Teja",
        grade: "New Crop Spot Range",
        unit: "Rs/Quintal",
        date: "2025-02-01",
        minPrice: 13000,
        modalPrice: 13850,
        maxPrice: 14700,
        arrivalsQuintals: null
      }
    ];
  }
  return rows
    .map((r) => {
      const modal = Number(r.modal_price || 0);
      const min = Number(r.min_price || modal);
      const max = Number(r.max_price || modal);
      return {
        source: r.source || "Official Dataset CSV",
        market: r.market || "Guntur AMC",
        commodity: r.commodity || "Red Chilli (Dry)",
        variety: r.variety || "UNSPECIFIED",
        grade: r.grade || "UNSPECIFIED",
        unit: "Rs/Quintal" as const,
        date: r.date,
        minPrice: min > 0 ? min : modal,
        modalPrice: modal,
        maxPrice: max > 0 ? max : modal,
        arrivalsQuintals: null
      };
    })
    .filter((r) => r.modalPrice > 0 && Boolean(r.date));
}

export interface ProductionStatRow {
  cropYear: string;
  state: string;
  areaHectares: number;
  productionTonnes: number;
  estimateType: string;
  source: string;
}

export function loadProductionStats(): ProductionStatRow[] {
  const rows = tryReadProcessedCsv("production_statistics.csv");
  if (!rows) return [];
  return rows
    .map((r) => ({
      cropYear: r.crop_year,
      state: r.state,
      areaHectares: Number(r.area_hectares || 0),
      productionTonnes: Number(r.production_tonnes || 0),
      estimateType: r.estimate_type,
      source: r.source
    }))
    .filter((r) => r.productionTonnes > 0);
}
