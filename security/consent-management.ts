import crypto from "crypto";
import { writeAuditEvent } from "./audit-logger";
import { SecurityError } from "./security-errors";

export type ConsentPurpose =
  | "decision_assist"
  | "drying_log"
  | "tariff_share"
  | "weather_location"
  | "buyer_passport";

export interface ConsentRecord {
  consentId: string;
  farmerUserId: string;
  granteeOrgId: string | null;
  purpose: ConsentPurpose;
  noticeVersion: string;
  grantedAtUtc: string;
  expiresAtUtc: string | null;
  withdrawnAtUtc: string | null;
}

const consentStore: ConsentRecord[] = [];
const noticeVersions = new Map<string, string>();

export function recordPrivacyNoticeVersion(
  userId: string,
  version: string
): void {
  noticeVersions.set(userId, version);
}

export function recordUserConsent(params: {
  farmerUserId: string;
  granteeOrgId: string | null;
  purpose: ConsentPurpose;
  noticeVersion: string;
  expiresAtUtc?: string | null;
}): ConsentRecord {
  const rec: ConsentRecord = {
    consentId: `cns-${crypto.randomUUID().slice(0, 10)}`,
    farmerUserId: params.farmerUserId,
    granteeOrgId: params.granteeOrgId,
    purpose: params.purpose,
    noticeVersion: params.noticeVersion,
    grantedAtUtc: new Date().toISOString(),
    expiresAtUtc: params.expiresAtUtc ?? null,
    withdrawnAtUtc: null
  };
  consentStore.push(rec);
  recordPrivacyNoticeVersion(params.farmerUserId, params.noticeVersion);
  writeAuditEvent({
    actorId: params.farmerUserId,
    organizationId: params.granteeOrgId,
    action: "CONSENT_GRANTED",
    resourceType: "consent",
    resourceId: rec.consentId,
    outcome: "allow",
    reasonCode: params.purpose
  });
  return rec;
}

export function verifyConsentScope(params: {
  farmerUserId: string;
  granteeOrgId: string | null;
  purpose: ConsentPurpose;
}): boolean {
  const now = Date.now();
  return consentStore.some(
    (c) =>
      c.farmerUserId === params.farmerUserId &&
      c.granteeOrgId === params.granteeOrgId &&
      c.purpose === params.purpose &&
      c.withdrawnAtUtc === null &&
      (c.expiresAtUtc === null || Date.parse(c.expiresAtUtc) > now)
  );
}

export function requireVerifiedConsent(params: {
  farmerUserId: string;
  granteeOrgId: string | null;
  purpose: ConsentPurpose;
}): void {
  if (!verifyConsentScope(params)) {
    throw new SecurityError(
      "CONSENT_REQUIRED",
      403,
      `Explicit farmer consent is required for ${params.purpose}.`
    );
  }
}

export function withdrawUserConsent(params: {
  farmerUserId: string;
  granteeOrgId: string | null;
  purpose?: ConsentPurpose;
}): number {
  let count = 0;
  const nowIso = new Date().toISOString();
  for (const c of consentStore) {
    if (
      c.farmerUserId === params.farmerUserId &&
      c.granteeOrgId === params.granteeOrgId &&
      c.withdrawnAtUtc === null &&
      (!params.purpose || c.purpose === params.purpose)
    ) {
      c.withdrawnAtUtc = nowIso;
      count += 1;
    }
  }
  writeAuditEvent({
    actorId: params.farmerUserId,
    organizationId: params.granteeOrgId,
    action: "CONSENT_WITHDRAWN",
    resourceType: "consent",
    resourceId: params.granteeOrgId ?? "self",
    outcome: "allow",
    reasonCode: params.purpose ?? "ALL_PURPOSES"
  });
  return count;
}

export function clearConsentStoreForTests(): void {
  consentStore.length = 0;
  noticeVersions.clear();
}
