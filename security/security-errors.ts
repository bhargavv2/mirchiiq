export type SecurityErrorCode =
  | "UNAUTHENTICATED"
  | "SESSION_EXPIRED"
  | "MFA_REQUIRED"
  | "REAUTH_REQUIRED"
  | "FORBIDDEN"
  | "CROSS_TENANT_DENIED"
  | "PRIVILEGE_ESCALATION_DENIED"
  | "RATE_LIMIT_EXCEEDED"
  | "INVALID_CSRF"
  | "INVALID_ORIGIN"
  | "VALIDATION_ERROR"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "SSRF_BLOCKED"
  | "REPLAY_DETECTED"
  | "IDEMPOTENCY_CONFLICT"
  | "CONCURRENT_MODIFICATION"
  | "PASSWORD_POLICY_VIOLATION"
  | "COMPROMISED_PASSWORD"
  | "INVALID_CREDENTIALS"
  | "FILE_QUARANTINED"
  | "INTEGRITY_FAILURE"
  | "CONSENT_REQUIRED";

export class SecurityError extends Error {
  public readonly statusCode: number;
  public readonly code: SecurityErrorCode;
  public readonly safeMessage: string;

  constructor(code: SecurityErrorCode, statusCode: number, safeMessage: string) {
    super(safeMessage);
    this.name = "SecurityError";
    this.code = code;
    this.statusCode = statusCode;
    this.safeMessage = safeMessage;
  }
}

/**
 * Strips internal stack traces, SQL details, and enumeration hints before returning to callers.
 */
export function sanitizeErrorResponse(err: unknown): {
  status: number;
  body: { error: string; code: string };
} {
  if (err instanceof SecurityError) {
    return {
      status: err.statusCode,
      body: { error: err.safeMessage, code: err.code }
    };
  }
  return {
    status: 500,
    body: {
      error: "Request could not be completed safely.",
      code: "INTERNAL_ERROR"
    }
  };
}
