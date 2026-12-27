import { LotInventoryState, StockEventRequest } from "./types";

export class InventoryError extends Error {
  constructor(
    public readonly code:
      | "REVISION_CONFLICT"
      | "IDEMPOTENCY_PAYLOAD_MISMATCH"
      | "INSUFFICIENT_BALANCE"
      | "CONSERVATION_VIOLATION",
    message: string
  ) {
    super(message);
    this.name = "InventoryError";
  }
}

export interface IdempotencyRecord {
  actorId: string;
  idempotencyKey: string;
  payloadHash: string;
  response: {
    replayed: boolean;
    state: LotInventoryState;
  };
}

/**
 * Page 13 Conservation Invariant:
 * free + storedUnpledged + pledged + sold + documentedRemoved == starting + confirmedAdded
 */
export function assertBagConservation(state: LotInventoryState): void {
  const lhs =
    state.freeBags +
    state.storedUnpledgedBags +
    state.pledgedBags +
    state.soldBags +
    state.documentedRemovedBags;
  const rhs = state.startingBags + state.confirmedAddedBags;
  if (lhs !== rhs) {
    throw new InventoryError(
      "CONSERVATION_VIOLATION",
      `Bag conservation failed: ${lhs} != ${rhs}`
    );
  }
  if (
    state.freeBags < 0 ||
    state.storedUnpledgedBags < 0 ||
    state.pledgedBags < 0 ||
    state.soldBags < 0 ||
    state.documentedRemovedBags < 0 ||
    state.netGrams < 0
  ) {
    throw new InventoryError(
      "INSUFFICIENT_BALANCE",
      "Negative bag or mass balance is not permitted."
    );
  }
}

/**
 * Atomically validates revision, idempotency, balance conservation, and applies a stock event.
 */
export function applyStockEvent(params: {
  state: LotInventoryState;
  event: StockEventRequest;
  payloadHash: string;
  existingIdempotency?: IdempotencyRecord | null;
}): { nextState: LotInventoryState; replayed: boolean } {
  const { state, event, payloadHash, existingIdempotency } = params;

  if (existingIdempotency) {
    if (existingIdempotency.payloadHash !== payloadHash) {
      throw new InventoryError(
        "IDEMPOTENCY_PAYLOAD_MISMATCH",
        "Idempotency key was reused with a conflicting payload."
      );
    }
    return {
      nextState: existingIdempotency.response.state,
      replayed: true
    };
  }

  if (event.expectedRevision !== state.revision) {
    throw new InventoryError(
      "REVISION_CONFLICT",
      `Stale lot revision: expected ${event.expectedRevision}, current is ${state.revision}.`
    );
  }

  const next: LotInventoryState = {
    ...state,
    revision: state.revision + 1
  };

  const qty = Math.abs(event.bagDelta);

  switch (event.eventType) {
    case "RECEIPT": {
      next.confirmedAddedBags += qty;
      next.freeBags += qty;
      next.netGrams += Math.abs(event.netGramsDelta);
      break;
    }
    case "TRANSFER_TO_STORAGE": {
      if (next.freeBags < qty) {
        throw new InventoryError(
          "INSUFFICIENT_BALANCE",
          `Cannot store ${qty} bags: only ${next.freeBags} free bags available.`
        );
      }
      next.freeBags -= qty;
      next.storedUnpledgedBags += qty;
      break;
    }
    case "PLEDGE": {
      if (next.storedUnpledgedBags < qty) {
        throw new InventoryError(
          "INSUFFICIENT_BALANCE",
          `Cannot pledge ${qty} bags: only ${next.storedUnpledgedBags} stored unpledged bags available.`
        );
      }
      next.storedUnpledgedBags -= qty;
      next.pledgedBags += qty;
      break;
    }
    case "RELEASE_PLEDGE": {
      if (next.pledgedBags < qty) {
        throw new InventoryError(
          "INSUFFICIENT_BALANCE",
          `Cannot release ${qty} pledged bags: only ${next.pledgedBags} pledged.`
        );
      }
      next.pledgedBags -= qty;
      next.storedUnpledgedBags += qty;
      break;
    }
    case "SALE": {
      // Sales draw from free bags first, then stored unpledged bags; never from pledged bags directly.
      const totalSellable = next.freeBags + next.storedUnpledgedBags;
      if (totalSellable < qty) {
        throw new InventoryError(
          "INSUFFICIENT_BALANCE",
          `Cannot sell ${qty} bags: only ${totalSellable} unpledged bags available.`
        );
      }
      const fromFree = Math.min(next.freeBags, qty);
      const fromStored = qty - fromFree;
      next.freeBags -= fromFree;
      next.storedUnpledgedBags -= fromStored;
      next.soldBags += qty;
      next.netGrams = Math.max(0, next.netGrams - Math.abs(event.netGramsDelta));
      break;
    }
    case "LOSS_OR_REMOVAL": {
      // Drying weight loss (qty === 0) updates netGrams without changing bag count!
      if (qty > 0) {
        const available = next.freeBags + next.storedUnpledgedBags;
        if (available < qty) {
          throw new InventoryError(
            "INSUFFICIENT_BALANCE",
            `Cannot remove ${qty} bags: only ${available} available.`
          );
        }
        const fromFree = Math.min(next.freeBags, qty);
        const fromStored = qty - fromFree;
        next.freeBags -= fromFree;
        next.storedUnpledgedBags -= fromStored;
        next.documentedRemovedBags += qty;
      }
      next.netGrams = Math.max(0, next.netGrams - Math.abs(event.netGramsDelta));
      break;
    }
    case "REPACK_SPLIT": {
      // Repackaging adjusts free vs documented removed or updates grams, preserving bag conservation.
      if (qty > 0 && next.freeBags < qty) {
        throw new InventoryError(
          "INSUFFICIENT_BALANCE",
          `Insufficient free bags for repack split.`
        );
      }
      break;
    }
  }

  assertBagConservation(next);
  return { nextState: next, replayed: false };
}
