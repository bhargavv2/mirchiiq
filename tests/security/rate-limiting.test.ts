import { beforeEach, describe, expect, it } from "vitest";
import {
  enforceRateLimit,
  resetRateLimitsForTests,
  SecurityError
} from "@/security";

describe("Rate limiting and abuse prevention", () => {
  beforeEach(() => {
    resetRateLimitsForTests();
  });

  it("enforces login (5/15m) and OTP (3/15m) limits", () => {
    for (let i = 0; i < 5; i += 1) {
      enforceRateLimit({ endpoint: "login", clientIp: "1.2.3.4", actorId: "u1" });
    }
    expect(() =>
      enforceRateLimit({ endpoint: "login", clientIp: "1.2.3.4", actorId: "u1" })
    ).toThrowError(SecurityError);

    for (let i = 0; i < 3; i += 1) {
      enforceRateLimit({ endpoint: "otp", clientIp: "1.2.3.4", actorId: "u1" });
    }
    expect(() =>
      enforceRateLimit({ endpoint: "otp", clientIp: "1.2.3.4", actorId: "u1" })
    ).toThrowError(SecurityError);
  });
});
