import { describe, expect, it } from "vitest";
import {
  ActiveSession,
  preventCrossTenantAccess,
  SecurityError,
  validateDatabaseMutation,
  validateTenantContext
} from "@/security";

function makeOperator(userId: string, orgId: string): ActiveSession {
  return {
    sessionId: `sid-${userId}`,
    userId,
    role: "cold_storage_operator",
    organizationId: orgId,
    mfaVerified: true,
    deviceLabel: "Test",
    clientIp: "127.0.0.1",
    issuedAtMs: Date.now(),
    lastReauthenticatedAtMs: Date.now(),
    expiresAtMs: Date.now() + 3600_000,
    revoked: false
  };
}

describe("Multi-tenant database & organization isolation", () => {
  it("blocks Company A operator from modifying or reading Company B tariff/lot", () => {
    const opCompanyA = makeOperator("op-a", "company-a");
    expect(() =>
      preventCrossTenantAccess({
        session: opCompanyA,
        resourceTenantOrgId: "company-b"
      })
    ).toThrowError(SecurityError);
  });

  it("never trusts a spoofed organizationId from the frontend", () => {
    const opCompanyA = makeOperator("op-a", "company-a");
    expect(() => validateTenantContext(opCompanyA, "company-b")).toThrowError(
      SecurityError
    );
    expect(validateTenantContext(opCompanyA, "company-a")).toBe("company-a");
  });

  it("blocks mass assignment of ownership or role fields", () => {
    const sanitized = validateDatabaseMutation({
      allowedFields: ["alias", "grade"],
      payload: {
        alias: "Teja Lot 1",
        grade: "Special",
        ownerUserId: "attacker",
        role: "platform_admin"
      }
    });
    expect(sanitized).toEqual({ alias: "Teja Lot 1", grade: "Special" });
    expect("ownerUserId" in sanitized).toBe(false);
    expect("role" in sanitized).toBe(false);
  });
});
