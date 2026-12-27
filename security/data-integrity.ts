import crypto from "crypto";
import { MarketObservation, RawMarketCsvRow, validateMarketRows } from "@/domain";
import { writeAuditEvent } from "./audit-logger";
import { validateExternalURL } from "./request-validation";
import { SecurityError } from "./security-errors";

export interface VerifiedDatasetSnapshot {
  datasetId: string;
  sourceUrl: string;
  checksumSha256: string;
  fetchedAtUtc: string;
  observations: MarketObservation[];
  flaggedAnomalies: Array<{
    date: string;
    variety: string;
    modalPricePaise: number;
    reason: string;
  }>;
  quarantinedCount: number;
}

const verifiedDatasetHistory: VerifiedDatasetSnapshot[] = [];

export function validateProviderDomain(urlStr: string): URL {
  return validateExternalURL(urlStr);
}

export function verifySourceProvenance(source: string): boolean {
  const allowed = [
    "data.gov.in",
    "agmarknet",
    "angrau",
    "pjtau",
    "open-meteo",
    "fallback"
  ];
  const lower = source.toLowerCase();
  return allowed.some((a) => lower.includes(a));
}

export function validateExternalDataSchema(rows: RawMarketCsvRow[]): void {
  if (!Array.isArray(rows)) {
    throw new SecurityError("VALIDATION_ERROR", 400, "Market dataset must be an array.");
  }
}

/**
 * Section 12: Price anomalies must be flagged for review rather than silently discarded,
 * since a sudden price collapse could be genuine.
 */
export function detectPriceAnomalies(
  observations: MarketObservation[],
  baselineModalPaise: number,
  thresholdPct = 35
): Array<{ date: string; variety: string; modalPricePaise: number; reason: string }> {
  if (baselineModalPaise <= 0) return [];
  const flagged: Array<{
    date: string;
    variety: string;
    modalPricePaise: number;
    reason: string;
  }> = [];

  for (const obs of observations) {
    const pctMove =
      (Math.abs(obs.modalPricePaise - baselineModalPaise) / baselineModalPaise) * 100;
    if (pctMove >= thresholdPct) {
      flagged.push({
        date: obs.date,
        variety: obs.variety,
        modalPricePaise: obs.modalPricePaise,
        reason: `Price moved ${pctMove.toFixed(1)}% from baseline (${baselineModalPaise} paise) — flagged for review, not discarded.`
      });
    }
  }
  return flagged;
}

export function deduplicateMarketRecords(rows: RawMarketCsvRow[]) {
  return validateMarketRows(rows);
}

export function quarantineInvalidRecords(rows: RawMarketCsvRow[]) {
  return validateMarketRows(rows).quarantined;
}

export function verifyDatasetChecksum(
  rawPayload: string,
  expectedChecksumSha256: string
): boolean {
  const actual = crypto.createHash("sha256").update(rawPayload, "utf8").digest("hex");
  return actual === expectedChecksumSha256;
}

export function validateDataFreshness(
  fetchedAtUtc: string,
  maxAgeHours = 72
): { fresh: boolean; ageHours: number } {
  const ageHours = (Date.now() - Date.parse(fetchedAtUtc)) / 3_600_000;
  return {
    fresh: Number.isFinite(ageHours) && ageHours >= 0 && ageHours <= maxAgeHours,
    ageHours: Number(ageHours.toFixed(2))
  };
}

export function recordDataIngestionAudit(snapshot: VerifiedDatasetSnapshot): void {
  verifiedDatasetHistory.push(snapshot);
  writeAuditEvent({
    actorId: "market-ingestion-service",
    action: "DATASET_INGESTED",
    resourceType: "market_snapshot",
    resourceId: snapshot.datasetId,
    outcome: "allow",
    reasonCode: "VERIFIED_CHECKSUM",
    severity: snapshot.quarantinedCount > 0 ? "medium" : "low",
    metadata: {
      checksum: snapshot.checksumSha256,
      quarantinedCount: snapshot.quarantinedCount,
      anomalyCount: snapshot.flaggedAnomalies.length
    }
  });
}

export function restoreLastVerifiedDataset(): VerifiedDatasetSnapshot | null {
  return verifiedDatasetHistory.length > 0
    ? verifiedDatasetHistory[verifiedDatasetHistory.length - 1]
    : null;
}
