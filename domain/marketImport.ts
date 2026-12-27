import { MarketObservation } from "./types";
import { rupeesToPaise } from "./units";

export interface RawMarketCsvRow {
  source: string;
  market: string;
  commodity: string;
  variety: string;
  grade?: string;
  unit: string;
  date: string;
  minPrice: number;
  modalPrice: number;
  maxPrice: number;
  arrivalsQuintals?: number | null;
}

export interface QuarantinedRow {
  rowIndex: number;
  reason: string;
  raw: RawMarketCsvRow;
}

export interface MarketImportResult {
  validObservations: MarketObservation[];
  quarantined: QuarantinedRow[];
  distinctMarkets: string[];
  distinctVarieties: string[];
  distinctGrades: string[];
}

const MARKET_ALIASES: Record<string, string> = {
  guntur: "Guntur",
  "guntur yard": "Guntur",
  "guntur amc": "Guntur",
  "guntur mirchi yard": "Guntur",
  tenali: "Tenali",
  piduguralla: "Piduguralla"
};

const VARIETY_ALIASES: Record<string, string> = {
  teja: "Teja",
  "s-17": "Teja",
  "teja s17": "Teja",
  guntur: "Guntur",
  "334": "Guntur-334",
  byadgi: "Byadgi",
  badiga: "Byadgi",
  normal: "Normal (Grouped)",
  special: "Special (Grouped)"
};

export function normalizeAlias(raw: string, map: Record<string, string>): string {
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, " ");
  return map[cleaned] ?? raw.trim();
}

/**
 * Page 11: Auditable import validation.
 * - Normalizes strings via approved alias lists
 * - Separates green chillies from dried pods
 * - Rejects non-positive prices, unexpected units, rows outside min <= modal <= max
 * - Quarantines duplicate-key conflicts instead of averaging them away
 * - Explicitly specifies missing grade as 'UNSPECIFIED'
 */
export function validateMarketRows(rows: RawMarketCsvRow[]): MarketImportResult {
  const quarantined: QuarantinedRow[] = [];
  const byKey = new Map<string, { obs: MarketObservation; rowIndex: number; raw: RawMarketCsvRow }>();
  const conflictedKeys = new Set<string>();

  rows.forEach((raw, idx) => {
    const market = normalizeAlias(raw.market || "", MARKET_ALIASES);
    const commodityRaw = (raw.commodity || "").trim();
    const commodityLower = commodityRaw.toLowerCase();
    const isGreen = commodityLower.includes("green");
    const cropType = isGreen ? "green_chilli" : "dried_pod";
    const commodity = isGreen ? "Green Chilli" : "Red Chilli (Dry)";
    const variety = normalizeAlias(raw.variety || "UNSPECIFIED", VARIETY_ALIASES);
    const grade = raw.grade && raw.grade.trim() ? raw.grade.trim() : "UNSPECIFIED";

    if (raw.unit !== "Rs/Quintal" && raw.unit !== "Rs/Kg") {
      quarantined.push({ rowIndex: idx, reason: `Unexpected unit: ${raw.unit}`, raw });
      return;
    }

    if (
      !Number.isFinite(raw.minPrice) ||
      !Number.isFinite(raw.modalPrice) ||
      !Number.isFinite(raw.maxPrice) ||
      raw.minPrice <= 0 ||
      raw.modalPrice <= 0 ||
      raw.maxPrice <= 0
    ) {
      quarantined.push({ rowIndex: idx, reason: "Non-positive price", raw });
      return;
    }

    if (!(raw.minPrice <= raw.modalPrice && raw.modalPrice <= raw.maxPrice)) {
      quarantined.push({
        rowIndex: idx,
        reason: `Price ordering invalid (min=${raw.minPrice}, modal=${raw.modalPrice}, max=${raw.maxPrice})`,
        raw
      });
      return;
    }

    const obs: MarketObservation = {
      source: raw.source.trim(),
      market,
      commodity,
      cropType,
      variety,
      grade,
      unit: raw.unit,
      date: raw.date.trim(),
      minPricePaise: rupeesToPaise(raw.minPrice),
      modalPricePaise: rupeesToPaise(raw.modalPrice),
      maxPricePaise: rupeesToPaise(raw.maxPrice),
      arrivalsQuintals: raw.arrivalsQuintals ?? null,
      revision: 1
    };

    const key = `${obs.source}|${obs.market}|${obs.commodity}|${obs.grade}|${obs.variety}|${obs.date}`;
    if (conflictedKeys.has(key)) {
      quarantined.push({ rowIndex: idx, reason: "Duplicate key conflict", raw });
      return;
    }

    const existing = byKey.get(key);
    if (existing) {
      if (existing.obs.modalPricePaise !== obs.modalPricePaise) {
        conflictedKeys.add(key);
        byKey.delete(key);
        quarantined.push({
          rowIndex: existing.rowIndex,
          reason: "Conflicting modal price for same source/market/commodity/grade/variety/date",
          raw: existing.raw
        });
        quarantined.push({
          rowIndex: idx,
          reason: "Conflicting modal price for same source/market/commodity/grade/variety/date",
          raw
        });
      }
      return;
    }

    byKey.set(key, { obs, rowIndex: idx, raw });
  });

  const validObservations = Array.from(byKey.values()).map((v) => v.obs);
  const distinctMarkets = Array.from(new Set(validObservations.map((o) => o.market)));
  const distinctVarieties = Array.from(new Set(validObservations.map((o) => o.variety)));
  const distinctGrades = Array.from(new Set(validObservations.map((o) => o.grade)));

  return {
    validObservations,
    quarantined,
    distinctMarkets,
    distinctVarieties,
    distinctGrades
  };
}
