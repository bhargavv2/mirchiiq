import {
  applyStockEvent,
  IdempotencyRecord,
  InventoryError
} from "../inventory";
import { LotInventoryState, StockEventRequest } from "../types";
import { validateInventoryTransition, verifyInventoryConservation } from "./constraints";

const reservations = new Map<string, { lotId: string; reservedBags: number }>();

export function reserveInventory(
  reservationId: string,
  state: LotInventoryState,
  bags: number
): void {
  const alreadyReserved = Array.from(reservations.values())
    .filter((r) => r.lotId === state.lotId)
    .reduce((s, r) => s + r.reservedBags, 0);
  if (bags + alreadyReserved > state.freeBags + state.storedUnpledgedBags) {
    throw new InventoryError(
      "INSUFFICIENT_BALANCE",
      "Cannot reserve more bags than unpledged available stock."
    );
  }
  reservations.set(reservationId, { lotId: state.lotId, reservedBags: bags });
}

export function releaseInventoryReservation(reservationId: string): void {
  reservations.delete(reservationId);
}

export function detectConcurrentModification(
  expectedRevision: number,
  currentRevision: number
): void {
  if (expectedRevision !== currentRevision) {
    throw new InventoryError(
      "REVISION_CONFLICT",
      `Concurrent modification detected: expected revision ${expectedRevision}, got ${currentRevision}.`
    );
  }
}

export function validateTransactionIdempotency(
  existing: IdempotencyRecord | null | undefined,
  payloadHash: string
): boolean {
  if (!existing) return false;
  if (existing.payloadHash !== payloadHash) {
    throw new InventoryError(
      "IDEMPOTENCY_PAYLOAD_MISMATCH",
      "Idempotency key reused with conflicting payload."
    );
  }
  return true;
}

export function executeAtomicTransaction(params: {
  state: LotInventoryState;
  event: StockEventRequest;
  payloadHash: string;
  existingIdempotency?: IdempotencyRecord | null;
}): { nextState: LotInventoryState; replayed: boolean } {
  const snapshotBefore = { ...params.state };
  try {
    if (!params.existingIdempotency) {
      detectConcurrentModification(params.event.expectedRevision, params.state.revision);
      validateInventoryTransition(
        params.state,
        params.event.eventType,
        Math.abs(params.event.bagDelta)
      );
    }
    return applyStockEvent(params);
  } catch (err) {
    rollbackFailedTransaction(snapshotBefore);
    throw err;
  }
}

export function rollbackFailedTransaction(snapshot: LotInventoryState): LotInventoryState {
  verifyInventoryConservation(snapshot);
  return { ...snapshot };
}

export function reconcileInventoryLedger(
  startingState: LotInventoryState,
  events: StockEventRequest[]
): LotInventoryState {
  let current = { ...startingState };
  for (const ev of events) {
    const { nextState } = applyStockEvent({
      state: current,
      event: { ...ev, expectedRevision: current.revision },
      payloadHash: `reconcile-${ev.idempotencyKey}`
    });
    current = nextState;
  }
  verifyInventoryConservation(current);
  return current;
}
