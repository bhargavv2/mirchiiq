import { describe, expect, it } from "vitest";
import {
  ActiveSession,
  authorizeResourceAccess,
  preventPrivilegeEscalation,
  registerUser,
  requirePermission,
  SecurityError,
  validateRoleAssignment
} from "@/security";

function makeSession(
  userId: string,
  role: ActiveSession["role"],
  organizationId: string | null
): ActiveSession {
  return {
    sessionId: `sid-${userId}`,
    userId,
    role,
    organizationId,
    mfaVerified: true,
    deviceLabel: "Test",
    clientIp: "127.0.0.1",
    issuedAtMs: Date.now(),
    lastReauthenticatedAtMs: Date.now(),
    expiresAtMs: Date.now() + 3600_000,
    revoked: false
  };
}

describe("RBAC & Privilege Escalation Protection", () => {
  it("denies Farmer A requesting Farmer B's financial obligations", () => {
    const farmerA = makeSession("farmer-a", "farmer", null);
    expect(() =>
      authorizeResourceAccess({
        session: farmerA,
        permission: "view_farmer_debts",
        resourceOwnerUserId: "farmer-b",
        authorizedOrgIds: [],
        hasExplicitConsent: false
      })
    ).toThrowError(SecurityError);
  });

  it("denies user modifying their own role to platform_admin", () => {
    const farmer = makeSession("farmer-a", "farmer", null);
    expect(() =>
      preventPrivilegeEscalation({
        actorSession: farmer,
        targetUserId: "farmer-a",
        requestedRole: "platform_admin"
      })
    ).toThrowError(SecurityError);

    expect(() =>
      registerUser({
        identifier: "attacker@example.com",
        password: "Attacker-Long-Pass-2026!",
        requestedRole: "platform_admin"
      })
    ).toThrowError(SecurityError);
  });

  it("prevents farmers from changing tariffs or viewing admin security dashboard", () => {
    const farmer = makeSession("farmer-a", "farmer", null);
    expect(() => requirePermission(farmer, "change_storage_tariffs")).toThrowError(
      SecurityError
    );
    expect(() => requirePermission(farmer, "view_security_dashboard")).toThrowError(
      SecurityError
    );

    const fpoAdmin = makeSession("fpo-1", "fpo_admin", "org-fpo-1");
    expect(() =>
      validateRoleAssignment({
        actorSession: fpoAdmin,
        targetUserId: "usr-2",
        targetOrganizationId: "org-fpo-2", // cross-org denied
        requestedRole: "cold_storage_operator"
      })
    ).toThrowError(SecurityError);
  });
});
