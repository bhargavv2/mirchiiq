import { ActiveSession, UserRole } from "./authentication";
import { recordSecurityViolation } from "./audit-logger";
import { Permission, ROLE_PERMISSION_MATRIX } from "./permissions";
import { SecurityError } from "./security-errors";

export function requireAuthentication(
  session: ActiveSession | null | undefined
): ActiveSession {
  if (!session || session.revoked || session.expiresAtMs <= Date.now()) {
    throw new SecurityError("UNAUTHENTICATED", 401, "Authentication required.");
  }
  return session;
}

export function requireRole(
  session: ActiveSession,
  allowedRoles: UserRole[]
): void {
  if (!allowedRoles.includes(session.role)) {
    recordSecurityViolation({
      actorId: session.userId,
      organizationId: session.organizationId,
      action: "ROLE_CHECK_FAILED",
      resourceType: "rbac",
      resourceId: allowedRoles.join(","),
      reasonCode: "FORBIDDEN_ROLE",
      severity: "high"
    });
    throw new SecurityError("FORBIDDEN", 403, "Insufficient role privileges.");
  }
}

export function requirePermission(
  session: ActiveSession,
  permission: Permission
): void {
  const allowed = ROLE_PERMISSION_MATRIX[session.role]?.has(permission);
  if (!allowed) {
    recordSecurityViolation({
      actorId: session.userId,
      organizationId: session.organizationId,
      action: "PERMISSION_DENIED",
      resourceType: "permission",
      resourceId: permission,
      reasonCode: "MISSING_PERMISSION",
      severity: "high"
    });
    throw new SecurityError("FORBIDDEN", 403, "Operation not permitted for this role.");
  }
}

export function verifyResourceOwnership(
  actorUserId: string,
  resourceOwnerUserId: string
): boolean {
  return actorUserId === resourceOwnerUserId;
}

export function verifyOrganizationMembership(
  session: ActiveSession,
  targetOrganizationId: string | null
): boolean {
  if (!session.organizationId || !targetOrganizationId) return false;
  return session.organizationId === targetOrganizationId;
}

export function verifyDelegatedAccess(params: {
  session: ActiveSession;
  resourceOwnerUserId: string;
  authorizedOrgIds: string[];
  hasExplicitConsent: boolean;
}): boolean {
  if (verifyResourceOwnership(params.session.userId, params.resourceOwnerUserId)) {
    return true;
  }
  if (!params.session.organizationId || !params.hasExplicitConsent) {
    return false;
  }
  return params.authorizedOrgIds.includes(params.session.organizationId);
}

export function preventPrivilegeEscalation(params: {
  actorSession: ActiveSession;
  targetUserId: string;
  requestedRole: UserRole;
}): void {
  // Never allow self-escalation to admin/operator
  if (
    params.actorSession.userId === params.targetUserId &&
    params.requestedRole !== params.actorSession.role
  ) {
    recordSecurityViolation({
      actorId: params.actorSession.userId,
      organizationId: params.actorSession.organizationId,
      action: "SELF_ROLE_MODIFICATION",
      resourceType: "membership",
      resourceId: params.targetUserId,
      reasonCode: "PRIVILEGE_ESCALATION_BLOCKED"
    });
    throw new SecurityError(
      "PRIVILEGE_ESCALATION_DENIED",
      403,
      "Users cannot modify their own role."
    );
  }
  if (
    params.requestedRole === "platform_admin" &&
    params.actorSession.role !== "platform_admin"
  ) {
    throw new SecurityError(
      "PRIVILEGE_ESCALATION_DENIED",
      403,
      "Only platform administrators may assign platform admin role."
    );
  }
}

export function validateRoleAssignment(params: {
  actorSession: ActiveSession;
  targetUserId: string;
  targetOrganizationId: string;
  requestedRole: UserRole;
}): void {
  requirePermission(params.actorSession, "assign_organization_roles");
  preventPrivilegeEscalation({
    actorSession: params.actorSession,
    targetUserId: params.targetUserId,
    requestedRole: params.requestedRole
  });
  if (
    params.actorSession.role === "fpo_admin" &&
    params.actorSession.organizationId !== params.targetOrganizationId
  ) {
    throw new SecurityError(
      "CROSS_TENANT_DENIED",
      403,
      "Cannot assign roles outside your organization."
    );
  }
}

export function authorizeResourceAccess(params: {
  session: ActiveSession;
  permission: Permission;
  resourceOwnerUserId: string;
  authorizedOrgIds: string[];
  hasExplicitConsent: boolean;
}): void {
  requirePermission(params.session, params.permission);
  const ok = verifyDelegatedAccess({
    session: params.session,
    resourceOwnerUserId: params.resourceOwnerUserId,
    authorizedOrgIds: params.authorizedOrgIds,
    hasExplicitConsent: params.hasExplicitConsent
  });
  if (!ok) {
    recordSecurityViolation({
      actorId: params.session.userId,
      organizationId: params.session.organizationId,
      action: "UNAUTHORIZED_RESOURCE_ACCESS",
      resourceType: "resource",
      resourceId: params.resourceOwnerUserId,
      reasonCode: "IDOR_BLOCKED"
    });
    throw new SecurityError("FORBIDDEN", 403, "Access denied.");
  }
}

export function revokeOrganizationAccess(params: {
  ownerUserId: string;
  revokedOrgId: string;
  authorizedOrgIds: string[];
}): string[] {
  return params.authorizedOrgIds.filter((id) => id !== params.revokedOrgId);
}
