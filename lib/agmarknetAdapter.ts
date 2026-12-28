import {
  ANGRAU_2023_2024_SERIES,
  ChilliLocationHub,
  ChilliVarietySpec,
  MarketImportResult,
  MarketObservation,
  RawMarketCsvRow,
  validateMarketRows
} from "@/domain";
import {
  detectPriceAnomalies,
  recordDataIngestionAudit,
  validateProviderDomain
} from "@/security";
import { sha256Hex } from "./authAndSecurity";
import {
  loadChilliVarieties,
  loadLocationHubs,
  loadOfficialHistoricalMarketRows,
  loadProductionStats,
  ProductionStatRow
} from "./marketDataLoader";

export interface FxRateSnapshot {
  base: "USD";
  quote: "INR";
  rate: number;
  date: string;
  source: string;
}

export interface MarketSnapshotRecord {
  status: "live_verified" | "cached_stale" | "unavailable_no_live_feed";
  snapshotVersion: string;
  fetchedAtUtc: string;
  tradingDate: string;
  sourceUrl: string;
  licenseNote: string;
  parserVersion: string;
  fileChecksum: string;
  isFallbackStale: boolean;
  observations: MarketObservation[];
  officialHistoricalObservations: MarketObservation[];
  varietiesCatalog: ChilliVarietySpec[];
  productionStatistics: ProductionStatRow[];
  locationHubs: ChilliLocationHub[];
  fxUsdInr: FxRateSnapshot | null;
  quarantinedCount: number;
  flaggedAnomalies: Array<{
    date: string;
    variety: string;
    modalPricePaise: number;
    reason: string;
  }>;
  angrauReferenceSeries: typeof ANGRAU_2023_2024_SERIES;
}

let cachedSnapshot: { fetchedAtMs: number; record: MarketSnapshotRecord } | null =
  null;
let cachedFx: { fetchedAtMs: number; rate: FxRateSnapshot } | null = null;
let inflightFxPromise: Promise<FxRateSnapshot | null> | null = null;
const inflightMarketByState = new Map<string, Promise<MarketSnapshotRecord>>();
let cachedOfficialHistorical: MarketObservation[] | null = null;
const MARKET_TTL_MS = 10 * 60 * 1000; // 10 minutes
const FX_TTL_MS = 30 * 60 * 1000; // 30 minutes

function getCachedOfficialHistorical(): MarketObservation[] {
  if (!cachedOfficialHistorical) {
    cachedOfficialHistorical = validateMarketRows(
      loadOfficialHistoricalMarketRows()
    ).validObservations;
  }
  return cachedOfficialHistorical;
}

async function fetchLiveUsdInrRate(): Promise<FxRateSnapshot | null> {
  if (cachedFx && Date.now() - cachedFx.fetchedAtMs < FX_TTL_MS) {
    return cachedFx.rate;
  }
  if (inflightFxPromise) {
    return inflightFxPromise;
  }
  inflightFxPromise = (async () => {
    try {
      const url = validateProviderDomain(
        "https://api.frankfurter.app/latest?from=USD&to=INR"
      );
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(url.toString(), {
        signal: controller.signal,
        cache: "no-store"
      });
      clearTimeout(timer);
      if (res.ok) {
        const json = (await res.json()) as {
          date?: string;
          rates?: { INR?: number };
        };
        const rate = json.rates?.INR;
        if (typeof rate === "number" && Number.isFinite(rate) && rate > 0) {
          const fx: FxRateSnapshot = {
            base: "USD",
            quote: "INR",
            rate,
            date: json.date ?? new Date().toISOString().slice(0, 10),
            source: "ECB / Frankfurter Live FX"
          };
          cachedFx = { fetchedAtMs: Date.now(), rate: fx };
          return fx;
        }
      }
    } catch {
      // Non-blocking export FX parity helper
    } finally {
      inflightFxPromise = null;
    }
    return cachedFx?.rate ?? null;
  })();
  return inflightFxPromise;
}

export function buildSnapshotFromRawRows(
  rows: RawMarketCsvRow[],
  meta: {
    sourceUrl: string;
    licenseNote: string;
    fetchedAtUtc?: string;
    isFallbackStale?: boolean;
    fxUsdInr?: FxRateSnapshot | null;
  }
): MarketSnapshotRecord {
  const imported: MarketImportResult = validateMarketRows(rows);
  const checksum = sha256Hex(JSON.stringify(rows));
  const fetchedAtUtc = meta.fetchedAtUtc ?? new Date().toISOString();
  const latestDate =
    imported.validObservations
      .map((o) => o.date)
      .sort()
      .pop() ?? "Unavailable";

  const flaggedAnomalies = detectPriceAnomalies(
    imported.validObservations,
    1_400_000,
    35
  );

  const officialHistoricalObservations = validateMarketRows(
    loadOfficialHistoricalMarketRows()
  ).validObservations;

  const snapshot: MarketSnapshotRecord = {
    status: meta.isFallbackStale ? "cached_stale" : "live_verified",
    snapshotVersion: `mkt-${checksum.slice(0, 10)}`,
    fetchedAtUtc,
    tradingDate: latestDate,
    sourceUrl: meta.sourceUrl,
    licenseNote: meta.licenseNote,
    parserVersion: "mirchiiq-market-parser-1.0",
    fileChecksum: checksum,
    isFallbackStale: Boolean(meta.isFallbackStale),
    observations: imported.validObservations,
    officialHistoricalObservations,
    varietiesCatalog: loadChilliVarieties(),
    productionStatistics: loadProductionStats(),
    locationHubs: loadLocationHubs(),
    fxUsdInr: meta.fxUsdInr ?? null,
    quarantinedCount: imported.quarantined.length,
    flaggedAnomalies,
    angrauReferenceSeries: ANGRAU_2023_2024_SERIES
  };

  if (imported.validObservations.length > 0) {
    cachedSnapshot = { fetchedAtMs: Date.now(), record: snapshot };
    recordDataIngestionAudit({
      datasetId: snapshot.snapshotVersion,
      sourceUrl: snapshot.sourceUrl,
      checksumSha256: checksum,
      fetchedAtUtc,
      observations: imported.validObservations,
      flaggedAnomalies,
      quarantinedCount: imported.quarantined.length
    });
  }
  return snapshot;
}

/**
 * Fetches live Data.gov.in AGMARKNET observations when DATA_GOV_IN_API_KEY is configured server-side,
 * plus live USD/INR export parity rate and verified Spices Board / ANGRAU / PJTAU datasets.
 * Never fabricates synthetic quotes inside `observations` when live AGMARKNET feed is unavailable.
 */
export async function getLatestMarketSnapshot(options?: {
  state?: string | null;
  forceRefresh?: boolean;
  includeLiveFx?: boolean;
}): Promise<MarketSnapshotRecord> {
  const apiKey = process.env.DATA_GOV_IN_API_KEY;
  const resourceId =
    process.env.DATA_GOV_IN_RESOURCE_ID ?? "9ef84268-d588-465a-a308-a864a43d0070";

  if (
    !options?.forceRefresh &&
    cachedSnapshot &&
    Date.now() - cachedSnapshot.fetchedAtMs < MARKET_TTL_MS &&
    apiKey
  ) {
    const fxUsdInr =
      options?.includeLiveFx === false ? null : await fetchLiveUsdInrRate();
    return {
      ...cachedSnapshot.record,
      fxUsdInr
    };
  }

  const stateKey = `${options?.state ?? "ALL"}:${options?.includeLiveFx === false ? "nofx" : "fx"}`;
  if (!options?.forceRefresh) {
    const existing = inflightMarketByState.get(stateKey);
    if (existing) return existing;
  }

  const task = (async (): Promise<MarketSnapshotRecord> => {
    const fxPromise =
      options?.includeLiveFx === false
        ? Promise.resolve<FxRateSnapshot | null>(null)
        : fetchLiveUsdInrRate();

    const agmarknetPromise = (async (): Promise<RawMarketCsvRow[] | null> => {
      if (!apiKey) return null;
      const stateFilter = options?.state
        ? `&filters[state]=${encodeURIComponent(options.state)}`
        : "";
      const rawUrl = `https://api.data.gov.in/resource/${encodeURIComponent(
        resourceId
      )}?api-key=${encodeURIComponent(
        apiKey
      )}&format=json&limit=100&filters[commodity]=Chillies${stateFilter}`;
      try {
        const validated = validateProviderDomain(rawUrl);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(validated.toString(), {
          signal: controller.signal,
          cache: "no-store"
        });
        clearTimeout(timer);

        if (res.ok) {
          const json = (await res.json()) as {
            records?: Array<Record<string, string>>;
          };
          const records = json.records ?? [];
          return records.map((r) => ({
            source: "data.gov.in/AGMARKNET",
            market: r.market ?? "Guntur",
            commodity: r.commodity ?? "Red Chilli (Dry)",
            variety: r.variety ?? "UNSPECIFIED",
            grade: r.grade ?? "UNSPECIFIED",
            unit: "Rs/Quintal",
            date: r.arrival_date ?? new Date().toISOString().slice(0, 10),
            minPrice: Number(r.min_price ?? 0),
            modalPrice: Number(r.modal_price ?? 0),
            maxPrice: Number(r.max_price ?? 0),
            arrivalsQuintals: null
          }));
        }
      } catch {
        // Fall through cleanly
      }
      return null;
    })();

    // Execute FX parity fetch & AGMARKNET feed fetch concurrently
    const [fxUsdInr, liveRows] = await Promise.all([fxPromise, agmarknetPromise]);

    if (liveRows && liveRows.length > 0) {
      const snap = buildSnapshotFromRawRows(liveRows, {
        sourceUrl: `https://api.data.gov.in/resource/${resourceId}`,
        licenseNote: "Government Open Data License - India (data.gov.in)",
        isFallbackStale: false,
        fxUsdInr
      });
      if (snap.observations.length > 0) {
        return snap;
      }
    }

    if (cachedSnapshot) {
      return {
        ...cachedSnapshot.record,
        status: "cached_stale",
        isFallbackStale: true,
        fxUsdInr
      };
    }

    const officialHistoricalObservations = getCachedOfficialHistorical();

    return {
      status: "unavailable_no_live_feed",
      snapshotVersion: "official-reference",
      fetchedAtUtc: new Date().toISOString(),
      tradingDate:
        officialHistoricalObservations[officialHistoricalObservations.length - 1]
          ?.date ?? "Unavailable",
      sourceUrl: "https://api.data.gov.in/resource/" + resourceId,
      licenseNote:
        "Live AGMARKNET feed unkeyed (set DATA_GOV_IN_API_KEY in Vercel/GitHub env for real-time daily mandi arrivals). Official ANGRAU / PJTAU / Spices Board datasets remain active.",
      parserVersion: "mirchiiq-market-parser-1.0",
      fileChecksum: "official-csv-verified",
      isFallbackStale: true,
      observations: [],
      officialHistoricalObservations,
      varietiesCatalog: loadChilliVarieties(),
      productionStatistics: loadProductionStats(),
      locationHubs: loadLocationHubs(),
      fxUsdInr,
      quarantinedCount: 0,
      flaggedAnomalies: [],
      angrauReferenceSeries: ANGRAU_2023_2024_SERIES
    };
  })().finally(() => {
    inflightMarketByState.delete(stateKey);
  });

  inflightMarketByState.set(stateKey, task);
  return task;
}
