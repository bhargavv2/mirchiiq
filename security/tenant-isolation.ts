import { ActiveSession } from "./authentication";
import { recordSecurityViolation } from "./audit-logger";
import { SecurityError } from "./security-errors";

export function validateTenantContext(
  session: ActiveSession,
  claimedOrgId?: string | null
): string | null {
  // Never trust an organization ID supplied by the frontend if it conflicts with session
  if (claimedOrgId && session.organizationId && claimedOrgId !== session.organizationId) {
    recordSecurityViolation({
      actorId: session.userId,
      organizationId: session.organizationId,
      action: "ORG_SPOOF_ATTEMPT",
      resourceType: "organization",
      resourceId: claimedOrgId,
      reasonCode: "CROSS_TENANT_SPOOF"
    });
    throw new SecurityError(
      "CROSS_TENANT_DENIED",
      403,
      "Organization context mismatch."
    );
  }
  return session.organizationId;
}

export function validateRowOwnership(
  session: ActiveSession,
  rowOwnerUserId: string
): void {
  if (session.userId !== rowOwnerUserId) {
    throw new SecurityError("FORBIDDEN", 403, "Row ownership check failed.");
  }
}

export function preventCrossTenantAccess(params: {
  session: ActiveSession;
  resourceTenantOrgId: string | null;
  resourceOwnerUserId?: string;
}): void {
  if (
    params.resourceOwnerUserId &&
    params.session.userId === params.resourceOwnerUserId
  ) {
    return;
  }
  if (
    !params.session.organizationId ||
    !params.resourceTenantOrgId ||
    params.session.organizationId !== params.resourceTenantOrgId
  ) {
    recordSecurityViolation({
      actorId: params.session.userId,
      organizationId: params.session.organizationId,
      action: "CROSS_TENANT_ACCESS",
      resourceType: "tenant_record",
      resourceId: params.resourceTenantOrgId ?? "unknown",
      reasonCode: "TENANT_ISOLATION_VIOLATION"
    });
    throw new SecurityError(
      "CROSS_TENANT_DENIED",
      403,
      "Cross-tenant access is denied."
    );
  }
}

export const enforceTenantIsolation = preventCrossTenantAccess;

export function validateDatabaseMutation(params: {
  allowedFields: readonly string[];
  payload: Record<string, unknown>;
}): Record<string, unknown> {
  // Prevent mass-assignment by copying only explicitly allowlisted writable fields
  const clean: Record<string, unknown> = {};
  for (const key of params.allowedFields) {
    if (key in params.payload) {
      clean[key] = params.payload[key];
    }
  }
  return clean;
}

export function enforceDatabaseConstraints(params: {
  nonNegativeIntegers: Record<string, number>;
}): void {
  for (const [field, val] of Object.entries(params.nonNegativeIntegers)) {
    if (!Number.isSafeInteger(val) || val < 0) {
      throw new SecurityError(
        "VALIDATION_ERROR",
        400,
        `${field} must be a non-negative safe integer.`
      );
    }
  }
}
