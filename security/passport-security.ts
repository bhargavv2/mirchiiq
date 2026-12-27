import { PublicPassportFields } from "@/domain";
import {
  generateSecureRandomToken,
  hashSensitiveIdentifier,
  signDataIntegrity,
  verifyDataIntegrity
} from "./encryption";
import { enforceRateLimit } from "./rate-limiter";
import { sanitizeUserText } from "./sanitization";
import { SecurityError } from "./security-errors";

const ALLOWED_PUBLIC_KEYS = new Set<keyof PublicPassportFields>([
  "lotAlias",
  "variety",
  "cropYear",
  "cropStatus",
  "stalkStatus",
  "bagCount",
  "recordedDates",
  "dryingMethodSummary",
  "latestMoistureEstimatePct",
  "latestMeterReadingPct",
  "evidenceStatus",
  "missingTests"
]);

export interface SignedPassportEnvelope {
  passportId: string;
  revision: number;
  tokenDigest: string;
  publicFields: PublicPassportFields;
  integritySignature: string;
  expiresAtUtc: string;
  revokedAtUtc: string | null;
}

export function generateSecurePassportToken(): {
  rawToken: string;
  tokenDigest: string;
} {
  const rawToken = generateSecureRandomToken(24);
  return { rawToken, tokenDigest: hashSensitiveIdentifier(rawToken) };
}

export function authorizePassportPublication(params: {
  actorUserId: string;
  lotOwnerUserId: string;
  hasDelegatedConsent: boolean;
}): void {
  if (params.actorUserId !== params.lotOwnerUserId && !params.hasDelegatedConsent) {
    throw new SecurityError(
      "FORBIDDEN",
      403,
      "Not authorized to publish buyer passport for this lot."
    );
  }
}

/**
 * Strips any unknown or private financial/PII keys before signing a public buyer snapshot.
 */
export function sanitizePublicPassport(
  input: Record<string, unknown>
): PublicPassportFields {
  const serialized = JSON.stringify(input).toLowerCase();
  const forbidden = [
    "cashdue",
    "amountdue",
    "debt",
    "obligation",
    "pledge",
    "loan",
    "phone",
    "aadhaar",
    "bank",
    "address"
  ];
  for (const term of forbidden) {
    if (serialized.includes(`"${term}`)) {
      throw new SecurityError(
        "VALIDATION_ERROR",
        400,
        "Private financial or personal identity fields are forbidden in buyer passports."
      );
    }
  }

  const out: Record<string, unknown> = {};
  for (const key of Object.keys(input)) {
    if (ALLOWED_PUBLIC_KEYS.has(key as keyof PublicPassportFields)) {
      const val = input[key];
      out[key] = typeof val === "string" ? sanitizeUserText(val) : val;
    }
  }
  return out as unknown as PublicPassportFields;
}

export function signPassportEnvelope(params: {
  passportId: string;
  revision: number;
  tokenDigest: string;
  publicFields: PublicPassportFields;
  expiresAtUtc: string;
}): SignedPassportEnvelope {
  const canonical = JSON.stringify({
    passportId: params.passportId,
    revision: params.revision,
    tokenDigest: params.tokenDigest,
    publicFields: params.publicFields,
    expiresAtUtc: params.expiresAtUtc
  });
  return {
    ...params,
    integritySignature: signDataIntegrity(canonical),
    revokedAtUtc: null
  };
}

export function verifyPassportIntegrity(envelope: SignedPassportEnvelope): boolean {
  const canonical = JSON.stringify({
    passportId: envelope.passportId,
    revision: envelope.revision,
    tokenDigest: envelope.tokenDigest,
    publicFields: envelope.publicFields,
    expiresAtUtc: envelope.expiresAtUtc
  });
  return verifyDataIntegrity(canonical, envelope.integritySignature);
}

export function validatePassportToken(
  envelope: SignedPassportEnvelope | null,
  rawToken: string
): SignedPassportEnvelope {
  if (!envelope) {
    throw new SecurityError("INVALID_CREDENTIALS", 404, "Passport not found.");
  }
  if (hashSensitiveIdentifier(rawToken) !== envelope.tokenDigest) {
    throw new SecurityError("INVALID_CREDENTIALS", 404, "Passport not found.");
  }
  if (envelope.revokedAtUtc) {
    throw new SecurityError("FORBIDDEN", 410, "Passport has been revoked.");
  }
  if (Date.parse(envelope.expiresAtUtc) <= Date.now()) {
    throw new SecurityError("SESSION_EXPIRED", 410, "Passport has expired.");
  }
  if (!verifyPassportIntegrity(envelope)) {
    throw new SecurityError(
      "INTEGRITY_FAILURE",
      500,
      "Passport integrity check failed."
    );
  }
  return envelope;
}

export function revokePassportEnvelope(
  envelope: SignedPassportEnvelope
): SignedPassportEnvelope {
  return { ...envelope, revokedAtUtc: new Date().toISOString() };
}

export function rotatePassportToken(envelope: SignedPassportEnvelope): {
  rawToken: string;
  nextEnvelope: SignedPassportEnvelope;
} {
  const { rawToken, tokenDigest } = generateSecurePassportToken();
  const nextEnvelope = signPassportEnvelope({
    passportId: envelope.passportId,
    revision: envelope.revision + 1,
    tokenDigest,
    publicFields: envelope.publicFields,
    expiresAtUtc: envelope.expiresAtUtc
  });
  return { rawToken, nextEnvelope };
}

export function recordPassportRevision(
  envelope: SignedPassportEnvelope,
  updatedFields: PublicPassportFields
): SignedPassportEnvelope {
  return signPassportEnvelope({
    passportId: envelope.passportId,
    revision: envelope.revision + 1,
    tokenDigest: envelope.tokenDigest,
    publicFields: updatedFields,
    expiresAtUtc: envelope.expiresAtUtc
  });
}

export function rateLimitPassportAccess(clientIp: string): void {
  enforceRateLimit({ endpoint: "public_passport", clientIp });
}
