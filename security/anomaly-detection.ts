import { listAuditEvents, recordSecurityViolation } from "./audit-logger";

export function detectSuspiciousActivity(params: {
  actorId: string;
  windowMinutes?: number;
  denyThreshold?: number;
}): { suspicious: boolean; recentDenies: number } {
  const windowMs = (params.windowMinutes ?? 15) * 60_000;
  const threshold = params.denyThreshold ?? 5;
  const cutoff = Date.now() - windowMs;

  const recentDenies = listAuditEvents(200).filter(
    (e) =>
      e.actorId === params.actorId &&
      e.outcome === "deny" &&
      Date.parse(e.timestamp) >= cutoff
  ).length;

  if (recentDenies >= threshold) {
    recordSecurityViolation({
      actorId: params.actorId,
      action: "ANOMALY_REPEATED_DENIES",
      resourceType: "auth_or_access",
      resourceId: params.actorId,
      reasonCode: "REPEATED_DENIED_REQUESTS",
      severity: "high",
      metadata: { recentDenies }
    });
    return { suspicious: true, recentDenies };
  }

  return { suspicious: false, recentDenies };
}
