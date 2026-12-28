import { beforeEach, describe, expect, it } from "vitest";
import {
  clearAuthStoreForTests,
  createOtpChallengeCookieHeader,
  createSandboxSession,
  createSessionCookieHeader,
  extractSessionFromCookieHeader,
  issueSessionForSandboxOrOtpUser,
  requestPhoneOtp,
  resetRateLimitsForTests,
  revokeAllSessions,
  verifyOtpChallengeFromCookie
} from "@/security";
import {
  resolveSandboxFarmerDossier,
  SANDBOX_FARMER_DOSSIERS,
  SANDBOX_TEST_ACCOUNTS
} from "@/lib/farmerDossiers";
import {
  GUNTUR_COLD_STORAGE_BENCHMARKS,
  GUNTUR_MANDI_DEDUCTIONS,
  GUNTUR_VARIETY_BENCHMARKS,
  SPICES_BOARD_QUALITY_THRESHOLDS,
  WDRA_FINANCING_TERMS
} from "@/lib/gunturResearchData";

describe("Stateless multi-Lambda auth, test farmer QR dossiers & Guntur benchmarks", () => {
  beforeEach(() => {
    clearAuthStoreForTests();
    resetRateLimitsForTests();
  });

  it("validates stateless v2 session cookie even when process memory is cleared (cold start)", () => {
    const session = createSandboxSession({
      userId: "usr-farmer-raju",
      clientIp: "10.0.0.5"
    });
    const setCookie = createSessionCookieHeader(session.sessionId, session);
    const cookiePair = setCookie.split(";")[0];

    // Simulate separate serverless Lambda invocation with clean in-memory store
    clearAuthStoreForTests();

    const restored = extractSessionFromCookieHeader(cookiePair);
    expect(restored).not.toBeNull();
    expect(restored?.userId).toBe("usr-farmer-raju");
    expect(restored?.role).toBe("farmer");

    // Revoking all sessions invalidates stateless cookies issued before revocation
    revokeAllSessions("usr-farmer-raju");
    expect(extractSessionFromCookieHeader(cookiePair)).toBeNull();
  });

  it("verifies OTP via signed challenge cookie across serverless instances", () => {
    const issued = requestPhoneOtp({
      phone: "+919848011101",
      clientIp: "10.0.0.9"
    });
    const otpCookie = createOtpChallengeCookieHeader(
      issued.normalizedPhone,
      issued.otpCode,
      300
    ).split(";")[0];

    // Simulate fresh serverless instance without shared Map
    clearAuthStoreForTests();

    expect(
      verifyOtpChallengeFromCookie(otpCookie, issued.normalizedPhone, issued.otpCode)
    ).toBe(true);

    const { session, isNewUser } = issueSessionForSandboxOrOtpUser({
      phone: "+919848011101",
      otp: issued.otpCode,
      clientIp: "10.0.0.9",
      cookieHeader: otpCookie
    });
    expect(isNewUser).toBe(false);
    expect(session.userId).toBe("usr-farmer-raju");
    expect(session.role).toBe("farmer");
  });

  it("resolves every farmer passport QR token & URL with conserved inventory and redacted debts", () => {
    expect(SANDBOX_TEST_ACCOUNTS.length).toBeGreaterThanOrEqual(5);
    expect(SANDBOX_FARMER_DOSSIERS.length).toBeGreaterThanOrEqual(4);

    for (const d of SANDBOX_FARMER_DOSSIERS) {
      const fromUrl = resolveSandboxFarmerDossier(
        `https://mirchiiq.amplify.app/p/${d.passportToken}`
      );
      expect(fromUrl?.lotId).toBe(d.lotId);
      expect(fromUrl?.dryingHistory.length).toBeGreaterThanOrEqual(3);
      expect(fromUrl?.movementHistory.length).toBeGreaterThanOrEqual(1);

      const { soldBags, storedUnpledgedBags, pledgedBags, freeBags, startingBags } =
        d.bagConservation;
      expect(soldBags + storedUnpledgedBags + pledgedBags + freeBags).toBe(startingBags);

      const serialized = JSON.stringify(fromUrl);
      expect(serialized).not.toContain("₹1,20,000");
      expect(serialized).not.toContain("120000");
    }
  });

  it("includes researched Guntur variety specs, mandi deductions, storage rent, and WDRA terms", () => {
    expect(GUNTUR_VARIETY_BENCHMARKS.some((v) => v.canonicalName === "Teja" && v.shuMax >= 100_000)).toBe(true);
    expect(GUNTUR_MANDI_DEDUCTIONS.some((m) => m.id === "adat-commission")).toBe(true);
    expect(GUNTUR_COLD_STORAGE_BENCHMARKS.length).toBeGreaterThanOrEqual(4);
    expect(SPICES_BOARD_QUALITY_THRESHOLDS.length).toBeGreaterThanOrEqual(4);
    expect(WDRA_FINANCING_TERMS.length).toBeGreaterThanOrEqual(2);
  });
});
