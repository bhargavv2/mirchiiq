import {
  ANGRAU_2023_2024_SERIES,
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
  quarantinedCount: number;
  flaggedAnomalies: Array<{
    date: string;
    variety: string;
    modalPricePaise: number;
    reason: string;
  }>;
  angrauReferenceSeries: typeof ANGRAU_2023_2024_SERIES;
}

let cachedSnapshot: MarketSnapshotRecord | null = null;

export function buildSnapshotFromRawRows(
  rows: RawMarketCsvRow[],
  meta: {
    sourceUrl: string;
    licenseNote: string;
    fetchedAtUtc?: string;
    isFallbackStale?: boolean;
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
    quarantinedCount: imported.quarantined.length,
    flaggedAnomalies,
    angrauReferenceSeries: ANGRAU_2023_2024_SERIES
  };

  if (imported.validObservations.length > 0) {
    cachedSnapshot = snapshot;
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
 * Fetches live Data.gov.in AGMARKNET observations when DATA_GOV_IN_API_KEY is configured server-side.
 * Never fabricates synthetic quotes as real AGMARKNET data when live feed is unavailable.
 */
export async function getLatestMarketSnapshot(): Promise<MarketSnapshotRecord> {
  const apiKey = process.env.DATA_GOV_IN_API_KEY;
  const resourceId =
    process.env.DATA_GOV_IN_RESOURCE_ID ?? "9ef84268-d588-465a-a308-a864a43d0070";

  if (apiKey) {
    const rawUrl = `https://api.data.gov.in/resource/${encodeURIComponent(
      resourceId
    )}?api-key=${encodeURIComponent(
      apiKey
    )}&format=json&limit=50&filters[state]=Andhra%20Pradesh&filters[district]=Guntur&filters[commodity]=Chillies`;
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
        const rows: RawMarketCsvRow[] = records.map((r) => ({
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
        const snap = buildSnapshotFromRawRows(rows, {
          sourceUrl: `https://api.data.gov.in/resource/${resourceId}`,
          licenseNote: "Government Open Data License - India (data.gov.in)",
          isFallbackStale: false
        });
        if (snap.observations.length > 0) {
          return snap;
        }
      }
    } catch {
      // Fall through to cached live snapshot or explicit unavailable response
    }
  }

  if (cachedSnapshot) {
    return {
      ...cachedSnapshot,
      status: "cached_stale",
      isFallbackStale: true
    };
  }

  return {
    status: "unavailable_no_live_feed",
    snapshotVersion: "unavailable",
    fetchedAtUtc: new Date().toISOString(),
    tradingDate: "Unavailable",
    sourceUrl: "https://api.data.gov.in/resource/" + resourceId,
    licenseNote:
      "Live AGMARKNET feed unavailable (DATA_GOV_IN_API_KEY not configured or upstream unreachable). No synthetic prices substituted.",
    parserVersion: "mirchiiq-market-parser-1.0",
    fileChecksum: "none",
    isFallbackStale: true,
    observations: [],
    quarantinedCount: 0,
    flaggedAnomalies: [],
    angrauReferenceSeries: ANGRAU_2023_2024_SERIES
  };
}
