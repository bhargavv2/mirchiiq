import { SecurityError } from "./security-errors";

export interface OfflineQueuedMutation {
  mutationId: string;
  actorId: string;
  lotId: string;
  expectedRevision: number;
  idempotencyKey: string;
  queuedAtUtc: string;
  expiresAtUtc: string;
  payload: Record<string, unknown>;
}

const processedOfflineIds = new Set<string>();

export function validateOfflineCache(cacheName: string): boolean {
  // Never store private financial data in a public service-worker cache
  const lower = cacheName.toLowerCase();
  return !lower.includes("private") && !lower.includes("financial") && !lower.includes("passport");
}

export async function purgeSensitiveCache(): Promise<void> {
  if (typeof caches !== "undefined") {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => k.includes("private") || k.includes("api"))
        .map((k) => caches.delete(k))
    );
  }
}

export function clearLocalDataOnLogout(): void {
  processedOfflineIds.clear();
  if (typeof sessionStorage !== "undefined") {
    sessionStorage.clear();
  }
  if (typeof localStorage !== "undefined") {
    // Only clear any non-auth local drafts if present; auth tokens are never stored in localStorage
    localStorage.removeItem("mirchiiq_guest_draft");
  }
}

export function expireOfflineData(
  queuedAtUtc: string,
  maxAgeHours = 24
): boolean {
  const ageMs = Date.now() - Date.parse(queuedAtUtc);
  return !Number.isFinite(ageMs) || ageMs > maxAgeHours * 3_600_000;
}

export function preventOfflineReplay(mutationId: string): void {
  if (processedOfflineIds.has(mutationId)) {
    throw new SecurityError(
      "REPLAY_DETECTED",
      409,
      "Offline mutation has already been processed."
    );
  }
  processedOfflineIds.add(mutationId);
}

export function verifyRecordVersion(
  expectedRevision: number,
  serverRevision: number
): void {
  if (expectedRevision !== serverRevision) {
    throw new SecurityError(
      "CONCURRENT_MODIFICATION",
      409,
      `Record version conflict: client expected ${expectedRevision}, server is at ${serverRevision}.`
    );
  }
}

export function validateQueuedMutation(
  mutation: OfflineQueuedMutation,
  serverRevision: number
): void {
  if (
    Date.parse(mutation.expiresAtUtc) <= Date.now() ||
    expireOfflineData(mutation.queuedAtUtc)
  ) {
    throw new SecurityError(
      "SESSION_EXPIRED",
      409,
      "Offline queued mutation expired before sync."
    );
  }
  preventOfflineReplay(mutation.mutationId);
  verifyRecordVersion(mutation.expectedRevision, serverRevision);
}

export function resolveSyncConflict(params: {
  expectedRevision: number;
  serverRevision: number;
}): { resolution: "apply" | "reject_require_refresh"; serverRevision: number } {
  if (params.expectedRevision === params.serverRevision) {
    return { resolution: "apply", serverRevision: params.serverRevision };
  }
  return {
    resolution: "reject_require_refresh",
    serverRevision: params.serverRevision
  };
}

export function clearOfflineReplayForTests(): void {
  processedOfflineIds.clear();
}
