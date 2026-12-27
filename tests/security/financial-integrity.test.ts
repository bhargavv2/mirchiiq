import { describe, expect, it } from "vitest";
import { POST as postDecisions } from "@/app/api/decisions/route";
import {
  invalidateStaleDecision,
  preventLookAheadBias,
  recordDecisionVersion,
  SIXTY_BAG_TEJA_FIXTURE,
  SYNTHETIC_TEST_SEASONS,
  verifyDecisionSignature
} from "@/domain";

describe("Financial calculation integrity & anti-tampering", () => {
  it("ignores browser-manipulated profit figures and recomputes trusted result server-side", async () => {
    const req = new Request("http://localhost/api/decisions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lotId: "demo-lot-60-teja",
        input: SIXTY_BAG_TEJA_FIXTURE,
        claimedBrowserResult: {
          sellAllTodayNetPaise: 99_999_900, // tampered by malicious browser
          smallestFeasibleBags: 5
        }
      })
    });

    const res = await postDecisions(req);
    expect(res.status).toBe(200);
    const json = await res.json();

    expect(json.browserClaimOverridden).toBe(true);
    expect(json.holdTheHeat.sellAllTodayNetPaise).toBe(32_628_000);
    expect(json.holdTheHeat.smallestFeasibleBags).toBe(23);
  });

  it("signs decision integrity records, detects tampering, and invalidates stale decisions", () => {
    const rec = recordDecisionVersion({
      input: SIXTY_BAG_TEJA_FIXTURE,
      marketDataVersion: "mkt-v1",
      storageTariffVersion: "tar-v1",
      simulationSeed: 20261228,
      dataFreshness: "synthetic_demo"
    });
    expect(verifyDecisionSignature(rec)).toBe(true);

    // Tamper with result
    const tampered = {
      ...rec,
      result: { ...rec.result, sellAllTodayNetPaise: 1 }
    };
    expect(verifyDecisionSignature(tampered)).toBe(false);

    const staleChecked = invalidateStaleDecision(rec, "mkt-v2", "tar-v1");
    expect(staleChecked.stale).toBe(true);
  });

  it("prevents look-ahead bias on historical seasons", () => {
    const filtered = preventLookAheadBias(SYNTHETIC_TEST_SEASONS, "2023-12-31");
    expect(filtered.every((s) => s.endWindowDate <= "2023-12-31")).toBe(true);
  });
});
