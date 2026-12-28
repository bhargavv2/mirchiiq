import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as postLogout } from "@/app/api/auth/logout/route";
import { POST as postPassports } from "@/app/api/passports/route";
import { getClientIp, issueCsrfHeaderForSession } from "@/lib/apiPipeline";
import { mirchiStore } from "@/lib/dataStore";
import {
  authenticateUser,
  clearAuthStoreForTests,
  createSessionCookieHeader,
  encryptSensitiveData,
  registerUser,
  resetRateLimitsForTests,
  signDataIntegrity,
  verifyIdentity
} from "@/security";

describe("hardening", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    clearAuthStoreForTests();
    resetRateLimitsForTests();
  });

  it("ignores a forged left-most forwarded IP", () => {
    const req = new Request("http://x", {
      headers: { "x-forwarded-for": "1.1.1.1, 9.9.9.9" }
    });
    expect(getClientIp(req)).toBe("9.9.9.9");
  });

  it("honors TRUSTED_PROXY_HOPS when reading right-side forwarded IP", () => {
    vi.stubEnv("TRUSTED_PROXY_HOPS", "2");
    const req = new Request("http://x", {
      headers: { "x-forwarded-for": "203.0.113.5, 198.51.100.7, 10.0.0.2" }
    });
    expect(getClientIp(req)).toBe("198.51.100.7");
  });

  it("refuses to sign in production without a secret", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("MIRCHIIQ_SIGNING_SECRET", "");
    expect(() => signDataIntegrity("a")).toThrow();
  });

  it("refuses to encrypt in production without a 64-hex data key", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("MIRCHIIQ_DATA_KEY_HEX", "not-64-hex");
    expect(() => encryptSensitiveData("secret-loan-amount")).toThrow();
  });

  it("enforces CSRF on cookie-authenticated mutations by default even when requireCsrf is omitted", async () => {
    mirchiStore.seedDefaults();
    const reg = registerUser({
      identifier: "csrf-farmer@example.in",
      password: "Guntur-Chilli-Harvest-2026!",
      requestedRole: "farmer"
    });
    verifyIdentity(reg.verificationToken);
    const { session } = authenticateUser({
      identifier: "csrf-farmer@example.in",
      password: "Guntur-Chilli-Harvest-2026!",
      clientIp: "198.51.100.9"
    });
    mirchiStore.ensureLotForTest({
      lotId: "csrf-test-lot",
      ownerUserId: reg.userId,
      authorizedOperators: [],
      inventory: {
        lotId: "csrf-test-lot",
        revision: 1,
        startingBags: 60,
        confirmedAddedBags: 0,
        freeBags: 60,
        storedUnpledgedBags: 0,
        pledgedBags: 0,
        soldBags: 0,
        documentedRemovedBags: 0,
        netGrams: 2_400_000
      },
      dryingSeries: {
        seriesId: "s-csrf",
        lotId: "csrf-test-lot",
        trayLabel: "Tray CSRF",
        initialMoisturePct: 75,
        initialMoistureMethod: "meter",
        readings: []
      }
    });

    const cookie = createSessionCookieHeader(session.sessionId).split(";")[0];

    // Without x-csrf-token header -> blocked (403)
    const blockedReq = new Request("http://localhost/api/passports", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Host: "localhost",
        Origin: "http://localhost",
        Cookie: cookie
      },
      body: JSON.stringify({
        lotId: "csrf-test-lot",
        publicFields: { variety: "Teja", bagCount: 60 }
      })
    });
    const blockedRes = await postPassports(blockedReq);
    expect(blockedRes.status).toBe(403);

    // Logout without x-csrf-token also blocked for cookie session
    const blockedLogout = await postLogout(
      new Request("http://localhost/api/auth/logout", {
        method: "POST",
        headers: {
          Host: "localhost",
          Origin: "http://localhost",
          Cookie: cookie
        }
      })
    );
    expect(blockedLogout.status).toBe(403);

    // With valid x-csrf-token header -> succeeds (201)
    const csrfToken = issueCsrfHeaderForSession(session);
    const allowedRes = await postPassports(
      new Request("http://localhost/api/passports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Host: "localhost",
          Origin: "http://localhost",
          Cookie: cookie,
          "x-csrf-token": csrfToken
        },
        body: JSON.stringify({
          lotId: "csrf-test-lot",
          publicFields: { variety: "Teja", bagCount: 60 }
        })
      })
    );
    expect(allowedRes.status).toBe(201);
  });
});
