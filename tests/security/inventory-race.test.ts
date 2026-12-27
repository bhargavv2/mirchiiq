import { describe, expect, it } from "vitest";
import {
  executeAtomicTransaction,
  InventoryError,
  preventDoublePledging,
  preventDoubleSelling,
  reconcileInventoryLedger,
  SIXTY_BAG_INVENTORY_FIXTURE,
  verifyInventoryConservation
} from "@/domain";

describe("Inventory conservation & race-condition protections", () => {
  it("prevents pledged bags from being sold without release", () => {
    const storedState = executeAtomicTransaction({
      state: { ...SIXTY_BAG_INVENTORY_FIXTURE },
      event: {
        lotId: "demo-lot-60-teja",
        expectedRevision: 1,
        idempotencyKey: "store-40",
        actorId: "f1",
        eventType: "TRANSFER_TO_STORAGE",
        bagDelta: 40,
        netGramsDelta: 0
      },
      payloadHash: "h1"
    }).nextState;

    const pledgedState = executeAtomicTransaction({
      state: storedState,
      event: {
        lotId: "demo-lot-60-teja",
        expectedRevision: 2,
        idempotencyKey: "pledge-40",
        actorId: "f1",
        eventType: "PLEDGE",
        bagDelta: 40,
        netGramsDelta: 0
      },
      payloadHash: "h2"
    }).nextState;

    expect(pledgedState.pledgedBags).toBe(40);
    expect(pledgedState.freeBags).toBe(20);

    // Attempting to sell 25 bags (> 20 unpledged) must fail!
    expect(() => preventDoubleSelling(pledgedState, 25)).toThrowError(InventoryError);
    // Attempting to pledge the same stored bags again must fail!
    expect(() => preventDoublePledging(pledgedState, 1)).toThrowError(InventoryError);
  });

  it("rejects simultaneous sale of same available bags and reconciles ledger", () => {
    const initial = { ...SIXTY_BAG_INVENTORY_FIXTURE };
    const first = executeAtomicTransaction({
      state: initial,
      event: {
        lotId: initial.lotId,
        expectedRevision: 1,
        idempotencyKey: "sale-1",
        actorId: "f1",
        eventType: "SALE",
        bagDelta: 35,
        netGramsDelta: 1_400_000
      },
      payloadHash: "h-sale-1"
    }).nextState;

    // Second concurrent sale expecting revision 1 fails
    expect(() =>
      executeAtomicTransaction({
        state: first,
        event: {
          lotId: initial.lotId,
          expectedRevision: 1,
          idempotencyKey: "sale-2",
          actorId: "f1",
          eventType: "SALE",
          bagDelta: 35,
          netGramsDelta: 1_400_000
        },
        payloadHash: "h-sale-2"
      })
    ).toThrowError(InventoryError);

    const reconciled = reconcileInventoryLedger(initial, [
      {
        lotId: initial.lotId,
        expectedRevision: 1,
        idempotencyKey: "rec-1",
        actorId: "f1",
        eventType: "SALE",
        bagDelta: 35,
        netGramsDelta: 1_400_000
      }
    ]);
    verifyInventoryConservation(reconciled);
    expect(reconciled.soldBags).toBe(35);
    expect(reconciled.freeBags).toBe(25);
  });
});
