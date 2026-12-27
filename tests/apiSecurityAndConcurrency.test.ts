import { beforeEach, describe, expect, it } from "vitest";
import { POST as postDecisions } from "@/app/api/decisions/route";
import { POST as postStockEvents } from "@/app/api/stock-events/route";
import { POST as postPassports } from "@/app/api/passports/route";
import { GET as getPassport } from "@/app/api/passports/[token]/route";
import { POST as revokePassport } from "@/app/api/passports/[token]/revoke/route";
import { SIXTY_BAG_TEJA_FIXTURE } from "@/domain";
import { getLatestMarketSnapshot } from "@/lib/agmarknetAdapter";
import { mirchiStore } from "@/lib/dataStore";
import { issueSignedJwt, resetRateLimitsForTests } from "@/security";

async function jwtReq(
  url: string,
  body: unknown,
  actor?: { sub: string; role?: "farmer" | "fpo_admin" | "cold_storage_operator" }
): Promise<Request> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json"
  };
  if (actor) {
    const token = await issueSignedJwt({
      sub: actor.sub,
      role: actor.role ?? "farmer"
    });
    headers.Authorization = `Bearer ${token}`;
  }
  return new Request(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body)
  });
}

describe("API authorization, JWT trust boundary, concurrency, and QR passport privacy", () => {
  beforeEach(() => {
    resetRateLimitsForTests();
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

  it("ignores spoofed x-mirchiiq-actor headers and requires verified JWT or session cookie", async () => {
    const spoofedHeaderReq = new Request("http://localhost/api/stock-events", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-mirchiiq-actor": "farmer-owner-1"
      },
      body: JSON.stringify({
        lotId: "private-lot-1",
        expectedRevision: 1,
        idempotencyKey: "spoof-1",
        eventType: "SALE",
        bagDelta: 10,
        netGramsDelta: 400_000
      })
    });
    const res = await postStockEvents(spoofedHeaderReq);
    expect(res.status).toBe(401);

    const forgedBearerReq = new Request("http://localhost/api/stock-events", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer invalid.forged.jwt"
      },
      body: JSON.stringify({
        lotId: "private-lot-1",
        expectedRevision: 1,
        idempotencyKey: "spoof-2",
        eventType: "SALE",
        bagDelta: 10,
        netGramsDelta: 400_000
      })
    });
    const forgedRes = await postStockEvents(forgedBearerReq);
    expect(forgedRes.status).toBe(401);
  });

  it("blocks unrelated operators and honors permission revocation with verified JWTs", async () => {
    const deniedRes = await postDecisions(
      await jwtReq(
        "http://localhost/api/decisions",
        { lotId: "private-lot-1", input: SIXTY_BAG_TEJA_FIXTURE },
        { sub: "unrelated-operator-99", role: "cold_storage_operator" }
      )
    );
    expect(deniedRes.status).toBe(403);

    const allowedRes = await postDecisions(
      await jwtReq(
        "http://localhost/api/decisions",
        { lotId: "private-lot-1", input: SIXTY_BAG_TEJA_FIXTURE },
        { sub: "fpo-op-1", role: "fpo_admin" }
      )
    );
    expect(allowedRes.status).toBe(200);

    mirchiStore.revokeOperatorAccess("private-lot-1", "farmer-owner-1", "fpo-op-1");
    const afterRevokeRes = await postDecisions(
      await jwtReq(
        "http://localhost/api/decisions",
        { lotId: "private-lot-1", input: SIXTY_BAG_TEJA_FIXTURE },
        { sub: "fpo-op-1", role: "fpo_admin" }
      )
    );
    expect(afterRevokeRes.status).toBe(403);
  });

  it("enforces duplicate transaction idempotency and rejects conflicting payloads & concurrent sales", async () => {
    const first = await postStockEvents(
      await jwtReq(
        "http://localhost/api/stock-events",
        {
          lotId: "private-lot-1",
          expectedRevision: 1,
          idempotencyKey: "req-40-bags",
          eventType: "SALE",
          bagDelta: 40,
          netGramsDelta: 1_600_000
        },
        { sub: "farmer-owner-1" }
      )
    );
    expect(first.status).toBe(200);
    const firstJson = await first.json();
    expect(firstJson.replayed).toBe(false);
    expect(firstJson.state.revision).toBe(2);

    const retry = await postStockEvents(
      await jwtReq(
        "http://localhost/api/stock-events",
        {
          lotId: "private-lot-1",
          expectedRevision: 1,
          idempotencyKey: "req-40-bags",
          eventType: "SALE",
          bagDelta: 40,
          netGramsDelta: 1_600_000
        },
        { sub: "farmer-owner-1" }
      )
    );
    expect(retry.status).toBe(200);
    const retryJson = await retry.json();
    expect(retryJson.replayed).toBe(true);

    const conflictingPayload = await postStockEvents(
      await jwtReq(
        "http://localhost/api/stock-events",
        {
          lotId: "private-lot-1",
          expectedRevision: 1,
          idempotencyKey: "req-40-bags",
          eventType: "SALE",
          bagDelta: 25,
          netGramsDelta: 1_000_000
        },
        { sub: "farmer-owner-1" }
      )
    );
    expect(conflictingPayload.status).toBe(409);

    const concurrentSale = await postStockEvents(
      await jwtReq(
        "http://localhost/api/stock-events",
        {
          lotId: "private-lot-1",
          expectedRevision: 1,
          idempotencyKey: "req-concurrent-40",
          eventType: "SALE",
          bagDelta: 40,
          netGramsDelta: 1_600_000
        },
        { sub: "farmer-owner-1" }
      )
    );
    expect(concurrentSale.status).toBe(409);
  });

  it("public QR passport omits all debts and reveals zero details once revoked", async () => {
    const badPassport = await postPassports(
      await jwtReq(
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
        { sub: "farmer-owner-1" }
      )
    );
    expect(badPassport.status).toBe(400);

    const created = await postPassports(
      await jwtReq(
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
        { sub: "farmer-owner-1" }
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

    const rev = await revokePassport(
      await jwtReq(
        `http://localhost/api/passports/${token}/revoke`,
        {},
        { sub: "farmer-owner-1" }
      ),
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

  it("fails safely when live AGMARKNET API key is absent (no fabricated quotes)", async () => {
    const prevKey = process.env.DATA_GOV_IN_API_KEY;
    delete process.env.DATA_GOV_IN_API_KEY;
    const snap = await getLatestMarketSnapshot();
    if (prevKey) process.env.DATA_GOV_IN_API_KEY = prevKey;

    expect(snap.status).toBe("unavailable_no_live_feed");
    expect(snap.observations).toEqual([]);
  });
});
