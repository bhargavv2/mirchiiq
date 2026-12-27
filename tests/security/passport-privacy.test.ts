import { describe, expect, it } from "vitest";
import {
  generateSecurePassportToken,
  revokePassportEnvelope,
  rotatePassportToken,
  sanitizePublicPassport,
  SecurityError,
  signPassportEnvelope,
  validatePassportToken,
  verifyPassportIntegrity
} from "@/security";

describe("QR passport privacy, signing, rotation, and revocation", () => {
  it("strips or rejects private financial fields and verifies HMAC integrity", () => {
    expect(() =>
      sanitizePublicPassport({
        lotAlias: "Lot 1",
        variety: "Teja",
        cashDue: 120000
      })
    ).toThrowError(SecurityError);

    const clean = sanitizePublicPassport({
      lotAlias: "Guntur Lot #1",
      variety: "Teja",
      cropYear: 2026,
      cropStatus: "new_crop",
      stalkStatus: "with_stalk",
      bagCount: 60,
      recordedDates: ["2026-12-27"],
      dryingMethodSummary: "Tray log",
      latestMoistureEstimatePct: 12.28,
      latestMeterReadingPct: 12.1,
      evidenceStatus: "valid_estimate",
      missingTests: ["No aflatoxin lab test"]
    });

    const { rawToken, tokenDigest } = generateSecurePassportToken();
    const env = signPassportEnvelope({
      passportId: "psp-1",
      revision: 1,
      tokenDigest,
      publicFields: clean,
      expiresAtUtc: new Date(Date.now() + 3600_000).toISOString()
    });

    expect(verifyPassportIntegrity(env)).toBe(true);
    expect(validatePassportToken(env, rawToken).publicFields.lotAlias).toBe(
      "Guntur Lot #1"
    );

    // Rotation invalidates old token
    const rotated = rotatePassportToken(env);
    expect(() => validatePassportToken(rotated.nextEnvelope, rawToken)).toThrowError(
      SecurityError
    );
    expect(
      validatePassportToken(rotated.nextEnvelope, rotated.rawToken).revision
    ).toBe(2);

    // Revocation blocks access
    const revoked = revokePassportEnvelope(rotated.nextEnvelope);
    expect(() => validatePassportToken(revoked, rotated.rawToken)).toThrowError(
      SecurityError
    );
  });
});
