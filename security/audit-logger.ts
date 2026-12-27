import crypto from "crypto";
import { redactSensitiveFields, signDataIntegrity } from "./encryption";

export type AuditSeverity = "low" | "medium" | "high" | "critical";

export interface SecurityAuditEvent {
  eventId: string;
  timestamp: string;
  actorId: string;
  organizationId: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  requestId: string;
  outcome: "allow" | "deny" | "error";
  reasonCode: string;
  severity: AuditSeverity;
  metadata: Record<string, unknown>;
  previousChainHash: string;
  chainHash: string;
}

const auditLedger: SecurityAuditEvent[] = [];
const alerts: Array<{ timestamp: string; eventId: string; message: string }> = [];

export function redactAuditPayload(
  payload: Record<string, unknown>
): Record<string, unknown> {
  return redactSensitiveFields(payload);
}

export function writeAuditEvent(params: {
  actorId: string;
  organizationId?: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  requestId?: string;
  outcome: "allow" | "deny" | "error";
  reasonCode: string;
  severity?: AuditSeverity;
  metadata?: Record<string, unknown>;
}): SecurityAuditEvent {
  const prevHash =
    auditLedger.length > 0
      ? auditLedger[auditLedger.length - 1].chainHash
      : "GENESIS";

  const base = {
    eventId: `sec-${crypto.randomUUID()}`,
    timestamp: new Date().toISOString(),
    actorId: params.actorId,
    organizationId: params.organizationId ?? null,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId,
    requestId: params.requestId ?? crypto.randomUUID(),
    outcome: params.outcome,
    reasonCode: params.reasonCode,
    severity: params.severity ?? (params.outcome === "deny" ? "high" : "low"),
    metadata: redactAuditPayload(params.metadata ?? {}),
    previousChainHash: prevHash
  };

  const chainHash = signDataIntegrity(JSON.stringify(base));
  const fullEvent: SecurityAuditEvent = { ...base, chainHash };
  auditLedger.push(fullEvent);

  if (fullEvent.severity === "critical") {
    alertSecurityAdministrator(fullEvent);
  }
  return fullEvent;
}

export function recordSecurityViolation(params: {
  actorId: string;
  organizationId?: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  reasonCode: string;
  severity?: AuditSeverity;
  metadata?: Record<string, unknown>;
}): SecurityAuditEvent {
  return writeAuditEvent({
    ...params,
    outcome: "deny",
    severity: params.severity ?? "critical"
  });
}

export function alertSecurityAdministrator(event: SecurityAuditEvent): void {
  alerts.push({
    timestamp: event.timestamp,
    eventId: event.eventId,
    message: `[${event.severity.toUpperCase()}] ${event.action} (${event.reasonCode})`
  });
}

export function verifyAuditIntegrity(events = auditLedger): boolean {
  let expectedPrev = "GENESIS";
  for (const ev of events) {
    if (ev.previousChainHash !== expectedPrev) return false;
    const { chainHash, ...rest } = ev;
    if (signDataIntegrity(JSON.stringify(rest)) !== chainHash) {
      return false;
    }
    expectedPrev = chainHash;
  }
  return true;
}

export function correlateRequestEvents(requestId: string): SecurityAuditEvent[] {
  return auditLedger.filter((e) => e.requestId === requestId);
}

export function enforceAuditRetention(maxAgeDays = 365): number {
  const cutoffMs = Date.now() - maxAgeDays * 86_400_000;
  const before = auditLedger.length;
  const kept = auditLedger.filter((e) => Date.parse(e.timestamp) >= cutoffMs);
  auditLedger.length = 0;
  auditLedger.push(...kept);
  return before - kept.length;
}

export function listAuditEvents(limit = 50): SecurityAuditEvent[] {
  return auditLedger.slice(-limit).reverse();
}

export function listSecurityAlerts(): typeof alerts {
  return [...alerts];
}

export function clearAuditLedgerForTests(): void {
  auditLedger.length = 0;
  alerts.length = 0;
}
