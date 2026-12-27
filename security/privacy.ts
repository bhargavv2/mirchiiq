import { writeAuditEvent } from "./audit-logger";
import { hashSensitiveIdentifier } from "./encryption";

export const PRIVACY_NOTICE_VERSION = "2026-12-28-v1";

export const BILINGUAL_PRIVACY_NOTICE = {
  version: PRIVACY_NOTICE_VERSION,
  te: {
    title: "MirchiIQ గోప్యతా సమాచారం (DPDP చట్టం)",
    summary:
      "మీ మిర్చి లెక్కలు, అప్పులు మరియు కళ్ళం రికార్డులు మీ అదుపులో ఉంటాయి. మేము ఆధార్ నంబర్లు, బ్యాంక్ పాస్‌వర్డ్‌లు లేదా ఇంటి ఖచ్చితమైన చిరునామాను సేకరించము.",
    rights: [
      "మీ అనుమతిని (Consent) ఎప్పుడైనా రద్దు చేయవచ్చు.",
      "మీ డేటా కాపీని డౌన్‌లోడ్ (Export) చేసుకోవచ్చు.",
      "మీ ఖాతా మరియు రికార్డుల తొలగింపును (Deletion) కోరవచ్చు.",
      "కొనుగోలుదారు QR పాస్‌పోర్ట్‌లో మీ అప్పులు లేదా నగదు అవసరాలు ఎప్పుడూ కనిపించవు."
    ]
  },
  en: {
    title: "MirchiIQ Privacy Notice (India DPDP Principles)",
    summary:
      "Your chilli inventory, financial obligations, and drying records remain under your control. MirchiIQ does not collect Aadhaar numbers, bank passwords, or exact residential addresses.",
    rights: [
      "Withdraw operator or buyer sharing consent at any time.",
      "Export your recorded lot, drying, and calculation history.",
      "Request correction or deletion of your account and personal records.",
      "Buyer QR passports strictly exclude farmer debts, obligations, and loan details."
    ]
  }
};

export interface DataRequestReceipt {
  requestId: string;
  userId: string;
  kind: "export" | "deletion" | "correction";
  status: "completed" | "queued";
  createdAtUtc: string;
}

export function requestDataExport(
  userId: string,
  userRecords: Record<string, unknown>
): { receipt: DataRequestReceipt; exportedBundle: Record<string, unknown> } {
  const receipt: DataRequestReceipt = {
    requestId: `exp-${Date.now()}`,
    userId,
    kind: "export",
    status: "completed",
    createdAtUtc: new Date().toISOString()
  };
  writeAuditEvent({
    actorId: userId,
    action: "DPDP_DATA_EXPORT",
    resourceType: "farmer_data",
    resourceId: userId,
    outcome: "allow",
    reasonCode: "USER_REQUESTED"
  });
  return { receipt, exportedBundle: userRecords };
}

export function requestAccountDeletion(
  userId: string,
  onDelete: () => void
): DataRequestReceipt {
  onDelete();
  writeAuditEvent({
    actorId: userId,
    action: "DPDP_ACCOUNT_DELETION",
    resourceType: "farmer_data",
    resourceId: userId,
    outcome: "allow",
    reasonCode: "USER_REQUESTED",
    severity: "medium"
  });
  return {
    requestId: `del-${Date.now()}`,
    userId,
    kind: "deletion",
    status: "completed",
    createdAtUtc: new Date().toISOString()
  };
}

export function correctPersonalData<T extends Record<string, unknown>>(
  userId: string,
  current: T,
  allowedCorrections: Partial<T>
): T {
  writeAuditEvent({
    actorId: userId,
    action: "DPDP_DATA_CORRECTION",
    resourceType: "farmer_data",
    resourceId: userId,
    outcome: "allow",
    reasonCode: "USER_CORRECTION"
  });
  return { ...current, ...allowedCorrections };
}

export function enforceDataRetention<T extends { createdAtUtc: string }>(
  records: T[],
  maxRetentionDays = 365
): T[] {
  const cutoff = Date.now() - maxRetentionDays * 86_400_000;
  return records.filter((r) => Date.parse(r.createdAtUtc) >= cutoff);
}

export function anonymizeAnalyticsData(params: {
  userId: string;
  village?: string;
  variety: string;
  bagCount: number;
}): { anonymousCohortHash: string; variety: string; bagCountBand: string } {
  const band =
    params.bagCount <= 25
      ? "1-25"
      : params.bagCount <= 60
      ? "26-60"
      : params.bagCount <= 150
      ? "61-150"
      : "150+";
  return {
    anonymousCohortHash: hashSensitiveIdentifier(params.userId, "analytics-cohort").slice(0, 12),
    variety: params.variety,
    bagCountBand: band
  };
}

export function restrictPersonalDataSharing(
  fields: Record<string, unknown>,
  consentedKeys: string[]
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of consentedKeys) {
    if (k in fields) out[k] = fields[k];
  }
  return out;
}
