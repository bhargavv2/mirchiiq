import { beforeEach, describe, expect, it } from "vitest";
import { POST as postDecisions } from "@/app/api/decisions/route";
import { POST as postStockEvents } from "@/app/api/stock-events/route";
import { POST as postPassports } from "@/app/api/passports/route";
import { GET as getPassport } from "@/app/api/passports/[token]/route";
import { POST as revokePassport } from "@/app/api/passports/[token]/revoke/route";
import { SIXTY_BAG_TEJA_FIXTURE } from "@/domain";
import { mirchiStore } from "@/lib/dataStore";

function jsonReq(url: string, body: unknown, actorId?: string): Request {
  const headers: Record<string, string> = {
    "Content-Type": "application/json"
  };
  if (actorId) {
    headers["x-mirchiiq-actor"] = actorId;
  }
  return new Request(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body)
  });
}

describe("API authorization, idempotency, concurrency, and QR passport privacy", () => {
  beforeEach(() => {
    mirchiStore.seedDefaults();
    mirchiStore.ensureLotForTest({
      lotId: "private-lot-1",
      ownerUserId: "farmer-owner-1",
      authorizedOperators: [{ userId: "fpo-op-1", purpose: "decision_assist" }],
      inventory: {
        lotId: "private-lot-1",
        revision: 1,
        startingBags: 60,
        confirmedAddedBags: 0,
        freeBags: 60,
        storedUnpledgedBags: 0,
        pledgedBags: 0,
        soldBags: 0,
        documentedRemovedBags: 0,
        netGrams: 2_400_000
      },
      dryingSeries: {
        seriesId: "s-priv",
        lotId: "private-lot-1",
        trayLabel: "Tray P1",
        initialMoisturePct: 75,
        initialMoistureMethod: "meter",
        readings: []
      }
    });
  });

  it("blocks unrelated operators and honors permission revocation", async () => {
    const deniedRes = await postDecisions(
      jsonReq(
        "http://localhost/api/decisions",
        { lotId: "private-lot-1", input: SIXTY_BAG_TEJA_FIXTURE },
        "unrelated-operator-99"
      )
    );
    expect(deniedRes.status).toBe(403);

    const allowedRes = await postDecisions(
      jsonReq(
        "http://localhost/api/decisions",
        { lotId: "private-lot-1", input: SIXTY_BAG_TEJA_FIXTURE },
        "fpo-op-1"
      )
    );
    expect(allowedRes.status).toBe(200);

    // Revoke operator consent and verify access is removed
    mirchiStore.revokeOperatorAccess("private-lot-1", "farmer-owner-1", "fpo-op-1");
    const afterRevokeRes = await postDecisions(
      jsonReq(
        "http://localhost/api/decisions",
        { lotId: "private-lot-1", input: SIXTY_BAG_TEJA_FIXTURE },
        "fpo-op-1"
      )
    );
    expect(afterRevokeRes.status).toBe(403);
  });

  it("enforces duplicate transaction idempotency and rejects conflicting payloads & concurrent sales", async () => {
    const first = await postStockEvents(
      jsonReq(
        "http://localhost/api/stock-events",
        {
          lotId: "private-lot-1",
          expectedRevision: 1,
          idempotencyKey: "req-40-bags",
          eventType: "SALE",
          bagDelta: 40,
          netGramsDelta: 1_600_000
        },
        "farmer-owner-1"
      )
    );
    expect(first.status).toBe(200);
    const firstJson = await first.json();
    expect(firstJson.replayed).toBe(false);
    expect(firstJson.state.revision).toBe(2);

    // Exact retry replays original response cleanly
    const retry = await postStockEvents(
      jsonReq(
        "http://localhost/api/stock-events",
        {
          lotId: "private-lot-1",
          expectedRevision: 1,
          idempotencyKey: "req-40-bags",
          eventType: "SALE",
          bagDelta: 40,
          netGramsDelta: 1_600_000
        },
        "farmer-owner-1"
      )
    );
    expect(retry.status).toBe(200);
    const retryJson = await retry.json();
    expect(retryJson.replayed).toBe(true);

    // Same idempotency key with conflicting payload fails with 409
    const conflictingPayload = await postStockEvents(
      jsonReq(
        "http://localhost/api/stock-events",
        {
          lotId: "private-lot-1",
          expectedRevision: 1,
          idempotencyKey: "req-40-bags",
          eventType: "SALE",
          bagDelta: 25,
          netGramsDelta: 1_000_000
        },
        "farmer-owner-1"
      )
    );
    expect(conflictingPayload.status).toBe(409);

    // Concurrent sale of another 40 bags at stale revision 1 fails with 409
    const concurrentSale = await postStockEvents(
      jsonReq(
        "http://localhost/api/stock-events",
        {
          lotId: "private-lot-1",
          expectedRevision: 1,
          idempotencyKey: "req-concurrent-40",
          eventType: "SALE",
          bagDelta: 40,
          netGramsDelta: 1_600_000
        },
        "farmer-owner-1"
      )
    );
    expect(concurrentSale.status).toBe(409);
  });

  it("public QR passport omits all debts and reveals zero details once revoked", async () => {
    // Reject passport containing private debt keys
    const badPassport = await postPassports(
      jsonReq(
        "http://localhost/api/passports",
        {
          lotId: "private-lot-1",
          publicFields: {
            lotAlias: "Lot A",
            variety: "Teja",
            cropYear: 2026,
            cropStatus: "new_crop",
            stalkStatus: "with_stalk",
            bagCount: 60,
            recordedDates: ["2026-12-27"],
            dryingMethodSummary: "Tray",
            latestMoistureEstimatePct: 12.28,
            latestMeterReadingPct: 12.1,
            evidenceStatus: "valid_estimate",
            missingTests: ["No aflatoxin test"],
            cashDue: 120000
          }
        },
        "farmer-owner-1"
      )
    );
    expect(badPassport.status).toBe(400);

    // Create valid passport
    const created = await postPassports(
      jsonReq(
        "http://localhost/api/passports",
        {
          lotId: "private-lot-1",
          publicFields: {
            lotAlias: "Lot A (Consented)",
            variety: "Teja",
            cropYear: 2026,
            cropStatus: "new_crop",
            stalkStatus: "with_stalk",
            bagCount: 60,
            recordedDates: ["2026-12-27"],
            dryingMethodSummary: "Labelled tray weight log",
            latestMoistureEstimatePct: 12.28,
            latestMeterReadingPct: 12.1,
            evidenceStatus: "valid_estimate",
            missingTests: ["No aflatoxin test"]
          }
        },
        "farmer-owner-1"
      )
    );
    expect(created.status).toBe(201);
    const { token } = await created.json();

    const fetched = await getPassport(new Request(`http://localhost/api/passports/${token}`), {
      params: Promise.resolve({ token })
    });
    expect(fetched.status).toBe(200);
    expect(fetched.headers.get("X-Robots-Tag")).toContain("noindex");
    const pubJson = await fetched.json();
    expect(pubJson.publicFields.lotAlias).toBe("Lot A (Consented)");
    expect(JSON.stringify(pubJson)).not.toContain("120000");

    // Revoke passport and confirm buyer gets 410 Gone with no private details
    const rev = await revokePassport(
      jsonReq(`http://localhost/api/passports/${token}/revoke`, {}, "farmer-owner-1"),
      { params: Promise.resolve({ token }) }
    );
    expect(rev.status).toBe(200);

    const afterRev = await getPassport(
      new Request(`http://localhost/api/passports/${token}`),
      { params: Promise.resolve({ token }) }
    );
    expect(afterRev.status).toBe(410);
    const afterJson = await afterRev.json();
    expect(afterJson.publicFields).toBeUndefined();
  });
});
