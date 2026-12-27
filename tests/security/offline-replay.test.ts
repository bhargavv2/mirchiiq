import { beforeEach, describe, expect, it } from "vitest";
import {
  clearOfflineReplayForTests,
  resolveSyncConflict,
  SecurityError,
  validateOfflineCache,
  validateQueuedMutation
} from "@/security";

describe("Offline & PWA security", () => {
  beforeEach(() => {
    clearOfflineReplayForTests();
  });

  it("blocks private financial service-worker caches and prevents offline replay & version conflicts", () => {
    expect(validateOfflineCache("mirchiiq-shell-v1")).toBe(true);
    expect(validateOfflineCache("mirchiiq-private-financial-v1")).toBe(false);
    expect(validateOfflineCache("mirchiiq-passport-cache")).toBe(false);

    const mutation = {
      mutationId: "mut-1",
      actorId: "farmer-1",
      lotId: "lot-1",
      expectedRevision: 3,
      idempotencyKey: "idem-1",
      queuedAtUtc: new Date().toISOString(),
      expiresAtUtc: new Date(Date.now() + 3600_000).toISOString(),
      payload: { bagDelta: 10 }
    };

    validateQueuedMutation(mutation, 3);
    // Replay of same offline mutation fails
    expect(() => validateQueuedMutation(mutation, 3)).toThrowError(SecurityError);

    expect(resolveSyncConflict({ expectedRevision: 3, serverRevision: 4 }).resolution).toBe(
      "reject_require_refresh"
    );
  });
});
