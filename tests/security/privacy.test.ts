import { beforeEach, describe, expect, it } from "vitest";
import {
  BILINGUAL_PRIVACY_NOTICE,
  clearAuditLedgerForTests,
  clearConsentStoreForTests,
  decryptAuthorizedData,
  encryptSensitiveData,
  PRIVACY_NOTICE_VERSION,
  recordUserConsent,
  requestAccountDeletion,
  requestDataExport,
  requireVerifiedConsent,
  SecurityError,
  verifyAuditIntegrity,
  verifyConsentScope,
  withdrawUserConsent
} from "@/security";

describe("Privacy (DPDP), AES-256-GCM encryption, and tamper-evident audit chain", () => {
  beforeEach(() => {
    clearConsentStoreForTests();
    clearAuditLedgerForTests();
  });

  it("provides bilingual Telugu/English notices and enforces consent grant & withdrawal", () => {
    expect(BILINGUAL_PRIVACY_NOTICE.te.title).toContain("MirchiIQ");
    expect(BILINGUAL_PRIVACY_NOTICE.en.rights.length).toBeGreaterThanOrEqual(4);

    recordUserConsent({
      farmerUserId: "farmer-1",
      granteeOrgId: "fpo-org-1",
      purpose: "decision_assist",
      noticeVersion: PRIVACY_NOTICE_VERSION
    });
    expect(
      verifyConsentScope({
        farmerUserId: "farmer-1",
        granteeOrgId: "fpo-org-1",
        purpose: "decision_assist"
      })
    ).toBe(true);

    withdrawUserConsent({
      farmerUserId: "farmer-1",
      granteeOrgId: "fpo-org-1",
      purpose: "decision_assist"
    });
    expect(() =>
      requireVerifiedConsent({
        farmerUserId: "farmer-1",
        granteeOrgId: "fpo-org-1",
        purpose: "decision_assist"
      })
    ).toThrowError(SecurityError);
  });

  it("supports DPDP export/deletion, AES-256-GCM encryption, and hash-chained audit verification", () => {
    const exp = requestDataExport("farmer-1", { lotAlias: "Lot 1" });
    expect(exp.receipt.status).toBe("completed");

    let deleted = false;
    const del = requestAccountDeletion("farmer-1", () => {
      deleted = true;
    });
    expect(deleted).toBe(true);
    expect(del.status).toBe("completed");

    const env = encryptSensitiveData("Private obligation ₹1,20,000");
    expect(env.alg).toBe("aes-256-gcm");
    expect(decryptAuthorizedData(env)).toBe("Private obligation ₹1,20,000");

    expect(verifyAuditIntegrity()).toBe(true);
  });
});
