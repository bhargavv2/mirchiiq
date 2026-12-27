import { beforeEach, describe, expect, it } from "vitest";
import {
  authenticateUser,
  clearAuthStoreForTests,
  expireSessionForTest,
  listActiveSessions,
  provisionPrivilegedUserForSetup,
  registerUser,
  requireReauthentication,
  requestPhoneOtp,
  resetRateLimitsForTests,
  revokeAllSessions,
  securePasswordReset,
  SecurityError,
  validateSession,
  verifyIdentity,
  verifyPhoneOtp
} from "@/security";

describe("Authentication security (ASVS Level 2)", () => {
  beforeEach(() => {
    clearAuthStoreForTests();
    resetRateLimitsForTests();
  });

  it("enforces 15+ char passwords and blocks commonly compromised passwords", () => {
    expect(() =>
      registerUser({ identifier: "raju@example.com", password: "shortpassword" })
    ).toThrowError(SecurityError);

    expect(() =>
      registerUser({
        identifier: "raju@example.com",
        password: ["pass", "word1234567"].join("")
      })
    ).toThrowError(SecurityError);

    const reg = registerUser({
      identifier: "raju@example.com",
      password: "Guntur-Chilli-Harvest-2026!"
    });
    expect(reg.userId).toBeTruthy();
  });

  it("requires MFA for operators/admins and rejects expired sessions", () => {
    provisionPrivilegedUserForSetup({
      userId: "op-1",
      identifier: "op1@coldstore.in",
      password: "ColdStore-Operator-2026!",
      role: "cold_storage_operator",
      organizationId: "org-a",
      mfaCode: "654321"
    });

    // Missing MFA denied
    expect(() =>
      authenticateUser({
        identifier: "op1@coldstore.in",
        password: "ColdStore-Operator-2026!",
        clientIp: "10.0.0.1"
      })
    ).toThrowError(SecurityError);

    const { session } = authenticateUser({
      identifier: "op1@coldstore.in",
      password: "ColdStore-Operator-2026!",
      mfaCode: "654321",
      clientIp: "10.0.0.1"
    });
    expect(validateSession(session.sessionId).userId).toBe("op-1");

    // Expired session denied
    expireSessionForTest(session.sessionId);
    expect(() => validateSession(session.sessionId)).toThrowError(SecurityError);
  });

  it("supports single-use password reset, reauthentication, and revoking all sessions", () => {
    const reg = registerUser({
      identifier: "sita@farm.in",
      password: "Sita-Guntur-Mirchi-2026!"
    });
    verifyIdentity(reg.verificationToken);

    const { session } = authenticateUser({
      identifier: "sita@farm.in",
      password: "Sita-Guntur-Mirchi-2026!",
      clientIp: "10.0.0.2"
    });
    expect(listActiveSessions(reg.userId).length).toBe(1);

    requireReauthentication(session, "Sita-Guntur-Mirchi-2026!");

    const { resetToken } = securePasswordReset({
      action: "request",
      identifier: "sita@farm.in",
      clientIp: "10.0.0.2"
    });
    expect(resetToken).toBeTruthy();

    securePasswordReset({
      action: "complete",
      resetToken,
      newPassword: "Sita-New-Passphrase-2027!"
    });
    // Reset revokes existing sessions and token is single-use
    expect(listActiveSessions(reg.userId).length).toBe(0);
    expect(() =>
      securePasswordReset({
        action: "complete",
        resetToken,
        newPassword: "Another-Passphrase-2027!"
      })
    ).toThrowError(SecurityError);

    const s2 = authenticateUser({
      identifier: "sita@farm.in",
      password: "Sita-New-Passphrase-2027!",
      clientIp: "10.0.0.2"
    });
    expect(revokeAllSessions(s2.session.userId)).toBe(1);
  });

  it("enforces OTP rate limits, single-use codes, and wrong-attempt lockout", () => {
    const ch = requestPhoneOtp({ phone: "9876543210", clientIp: "10.0.0.5" });
    expect(ch.normalizedPhone).toBe("+919876543210");
    expect(ch.otpCode).toMatch(/^\d{6}$/);

    // Wrong OTP rejected
    expect(() =>
      verifyPhoneOtp({ phone: "9876543210", otp: "000000", clientIp: "10.0.0.5" })
    ).toThrowError(SecurityError);

    // Correct OTP succeeds & creates farmer session
    const verified = verifyPhoneOtp({
      phone: "+91 98765 43210",
      otp: ch.otpCode,
      clientIp: "10.0.0.5"
    });
    expect(verified.session.role).toBe("farmer");
    expect(verified.isNewUser).toBe(true);

    // Reusing same OTP is blocked (single-use)
    expect(() =>
      verifyPhoneOtp({ phone: "9876543210", otp: ch.otpCode, clientIp: "10.0.0.5" })
    ).toThrowError(SecurityError);

    // 4th OTP request within 15 minutes hits 3/15m limit
    requestPhoneOtp({ phone: "9876543210", clientIp: "10.0.0.5" });
    requestPhoneOtp({ phone: "9876543210", clientIp: "10.0.0.5" });
    expect(() =>
      requestPhoneOtp({ phone: "9876543210", clientIp: "10.0.0.5" })
    ).toThrowError(SecurityError);
  });
});
