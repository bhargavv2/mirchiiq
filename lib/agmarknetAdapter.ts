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

const DEFAULT_FALLBACK_ROWS: RawMarketCsvRow[] = [
  {
    source: "AGMARKNET-Fallback-Snapshot",
    market: "Guntur",
    commodity: "Red Chilli (Dry)",
    variety: "Teja",
    grade: "UNSPECIFIED",
    unit: "Rs/Quintal",
    date: "2026-12-26",
    minPrice: 12200,
    modalPrice: 14000,
    maxPrice: 15100,
    arrivalsQuintals: 18400
  },
  {
    source: "AGMARKNET-Fallback-Snapshot",
    market: "Guntur",
    commodity: "Red Chilli (Dry)",
    variety: "Guntur-334",
    grade: "UNSPECIFIED",
    unit: "Rs/Quintal",
    date: "2026-12-26",
    minPrice: 10800,
    modalPrice: 12600,
    maxPrice: 13800,
    arrivalsQuintals: 12100
  }
];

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
      .pop() ?? "Unknown";

  const flaggedAnomalies = detectPriceAnomalies(
    imported.validObservations,
    1_400_000,
    35
  );

  const snapshot: MarketSnapshotRecord = {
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
      // Fall through to last good snapshot
    }
  }

  if (cachedSnapshot) {
    return { ...cachedSnapshot, isFallbackStale: true };
  }

  return buildSnapshotFromRawRows(DEFAULT_FALLBACK_ROWS, {
    sourceUrl: "local://tests/guntur-agmarknet-snapshot",
    licenseNote: "Synthetic / snapshot fallback fixture (not live market feed)",
    fetchedAtUtc: "2026-12-26T12:00:00Z",
    isFallbackStale: true
  });
}
