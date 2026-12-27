import { assertBagConservation, InventoryError } from "../inventory";
import { LotInventoryState, StockEventType } from "../types";

export function verifyInventoryConservation(state: LotInventoryState): void {
  assertBagConservation(state);
}

export function validateAvailableInventory(
  state: LotInventoryState,
  requestedBags: number,
  bucket: "free" | "stored_unpledged" | "sellable" | "pledged"
): void {
  if (requestedBags <= 0 || !Number.isInteger(requestedBags)) {
    throw new InventoryError(
      "INSUFFICIENT_BALANCE",
      "Requested bag quantity must be a positive whole integer."
    );
  }
  const available =
    bucket === "free"
      ? state.freeBags
      : bucket === "stored_unpledged"
      ? state.storedUnpledgedBags
      : bucket === "pledged"
      ? state.pledgedBags
      : state.freeBags + state.storedUnpledgedBags;

  if (requestedBags > available) {
    throw new InventoryError(
      "INSUFFICIENT_BALANCE",
      `Requested ${requestedBags} bags exceeds ${available} available in ${bucket}.`
    );
  }
}

export function preventDoubleSelling(
  state: LotInventoryState,
  bagsToSell: number
): void {
  validateAvailableInventory(state, bagsToSell, "sellable");
}

export function preventDoublePledging(
  state: LotInventoryState,
  bagsToPledge: number
): void {
  validateAvailableInventory(state, bagsToPledge, "stored_unpledged");
}

export function validateInventoryTransition(
  state: LotInventoryState,
  eventType: StockEventType,
  bagDelta: number
): void {
  if (eventType === "SALE") {
    preventDoubleSelling(state, bagDelta);
  } else if (eventType === "PLEDGE") {
    preventDoublePledging(state, bagDelta);
  } else if (eventType === "RELEASE_PLEDGE") {
    validateAvailableInventory(state, bagDelta, "pledged");
  } else if (eventType === "TRANSFER_TO_STORAGE") {
    validateAvailableInventory(state, bagDelta, "free");
  }
}
