import { describe, expect, it } from "vitest";
import {
  applyStockEvent,
  assertBagConservation,
  calculateHoldTheHeat,
  detectTenfoldUnitJump,
  evaluateBagSplit,
  evaluateDatedCreditTimeline,
  evaluateDryingSeries,
  evaluateWeatherAdvisory,
  InventoryError,
  passesBreakEvenThreshold,
  runDecisionScience,
  runWalkForwardBacktest,
  SIXTY_BAG_INVENTORY_FIXTURE,
  SIXTY_BAG_TEJA_FIXTURE,
  solveBreakEvenPrice,
  SYNTHETIC_TEST_SEASONS,
  validateMarketRows
} from "@/domain";

describe("Release-blocking suite (Page 16)", () => {
  it("1. 60-bag fixture: 22 sold leaves ₹1,14,696, 23 leaves ₹1,20,264, 60 yields ₹3,26,280", () => {
    const result = calculateHoldTheHeat(SIXTY_BAG_TEJA_FIXTURE);

    expect(result.netProceedsPerBagNowPaise).toBe(543_800); // ₹5,438
    expect(result.sellAllTodayNetPaise).toBe(32_628_000); // ₹3,26,280
    expect(result.smallestFeasibleBags).toBe(23);

    const split22 = evaluateBagSplit(SIXTY_BAG_TEJA_FIXTURE, 22);
    expect(split22.buyerPaysNowPaise).toBe(11_963_600); // ₹1,19,636
    expect(split22.prepaidStoragePaise).toBe(494_000); // ₹4,940
    expect(split22.cashByDeadlinePaise).toBe(11_469_600); // ₹1,14,696
    expect(split22.isFeasible).toBe(false);

    const split23 = evaluateBagSplit(SIXTY_BAG_TEJA_FIXTURE, 23);
    expect(split23.buyerPaysNowPaise).toBe(12_507_400); // ₹1,25,074
    expect(split23.prepaidStoragePaise).toBe(481_000); // ₹4,810
    expect(split23.cashByDeadlinePaise).toBe(12_026_400); // ₹1,20,264
    expect(split23.cushionPaise).toBe(26_400); // ₹264
    expect(split23.isFeasible).toBe(true);
  });

  it("2. Threshold boundary & sensitivities: ₹14,774 fails, ₹14,775 passes", () => {
    const be = solveBreakEvenPrice(SIXTY_BAG_TEJA_FIXTURE, 23);
    expect(be).not.toBeNull();
    expect(be!.exactBreakEvenPerQtlPaise).toBeCloseTo(1_477_487.9, 0);
    expect(be!.wholeRupeeBreakEvenPerQtlPaise).toBe(1_477_500); // ₹14,775

    expect(passesBreakEvenThreshold(SIXTY_BAG_TEJA_FIXTURE, 23, 1_477_400)).toBe(false);
    expect(passesBreakEvenThreshold(SIXTY_BAG_TEJA_FIXTURE, 23, 1_477_500)).toBe(true);

    // Page 8 scenario table checks (rounded to nearest rupee)
    expect(Math.round(be!.scenarios[0].totalCashAfterCostsPaise / 100)).toBe(287241);
    expect(Math.round(be!.scenarios[1].totalCashAfterCostsPaise / 100)).toBe(315378);
    expect(Math.round(be!.scenarios[2].totalCashAfterCostsPaise / 100)).toBe(343516);
    expect(Math.round(be!.scenarios[3].totalCashAfterCostsPaise / 100)).toBe(371654);

    // Sensitivity table checks
    expect(be!.sensitivities[0].wholeRupeeBreakEvenPerQtlPaise).toBe(1_433_200); // ₹14,332
    expect(be!.sensitivities[2].wholeRupeeBreakEvenPerQtlPaise).toBe(1_508_600); // ₹15,086
    expect(be!.sensitivities[3].wholeRupeeBreakEvenPerQtlPaise).toBe(1_556_400); // ₹15,564
  });

  it("3. Fee timing: prepaid reduces available cash now; withdrawal-only appears at withdrawal", () => {
    const withdrawalInput = {
      ...SIXTY_BAG_TEJA_FIXTURE,
      tariff: {
        ...SIXTY_BAG_TEJA_FIXTURE.tariff,
        billingMode: "at_withdrawal_per_retained_bag" as const
      }
    };
    const split22Withdrawal = evaluateBagSplit(withdrawalInput, 22);
    expect(split22Withdrawal.prepaidStoragePaise).toBe(0);
    expect(split22Withdrawal.withdrawalStoragePaise).toBe(494_000);
    expect(split22Withdrawal.cashByDeadlinePaise).toBe(11_963_600);

    const split23Withdrawal = evaluateBagSplit(withdrawalInput, 23);
    expect(split23Withdrawal.cashByDeadlinePaise).toBe(12_507_400);
  });

  it("4. Late advance (Page 9 timing test): disbursement 2 days late leaves ₹25,000 shortfall", () => {
    const timeline = evaluateDatedCreditTimeline({
      openingCashPaise: 0,
      settledSales: [
        { date: "2026-03-09", netProceedsPaise: 6_500_000, label: "Settled sales ₹65,000" }
      ],
      obligations: [
        { obligationId: "ob-mar10", label: "Payment due 10 March", amountDuePaise: 9_000_000, dueDate: "2026-03-10" }
      ],
      credit: {
        enabled: true,
        status: "approved",
        lenderName: "IOB",
        approvedNetAdvancePaise: 4_000_000, // ₹40,000
        disbursementDate: "2026-03-12",
        repaymentDate: "2026-07-12",
        annualInterestBps: 975,
        processingFeePaise: 0,
        marginBps: 2500,
        maxPledgeableBags: 30,
        isEligibleWarehouseReceipt: true,
        lenderReleaseRequired: true,
        freshValuationRequired: false
      }
    });

    expect(timeline.worstShortfallDate).toBe("2026-03-10");
    expect(timeline.worstShortfallPaise).toBe(2_500_000); // ₹25,000 shortfall
  });

  it("5. Sparse history & market import: <5 matched years blocks published odds; missing grade labeled", () => {
    const sparseResult = runDecisionScience({
      input: SIXTY_BAG_TEJA_FIXTURE,
      seasons: SYNTHETIC_TEST_SEASONS.slice(0, 4),
      marketCriteria: {
        market: "Guntur",
        commodity: "Red Chilli (Dry)",
        variety: "Teja",
        grade: "UNSPECIFIED"
      }
    });
    expect(sparseResult.publishedOddsAllowed).toBe(false);
    expect(sparseResult.evidenceStatus).toBe("insufficient_history");

    const seededSim = runDecisionScience({
      input: SIXTY_BAG_TEJA_FIXTURE,
      seasons: SYNTHETIC_TEST_SEASONS,
      marketCriteria: {
        market: "Guntur",
        commodity: "Red Chilli (Dry)",
        variety: "Teja",
        grade: "UNSPECIFIED"
      },
      seed: 12345
    });
    expect(seededSim.publishedOddsAllowed).toBe(true);
    expect(seededSim.simulatedPathCount).toBe(1000);
    expect(seededSim.uniqueUnderlyingSeasons).toBe(6);

    const backtest = runWalkForwardBacktest({
      input: SIXTY_BAG_TEJA_FIXTURE,
      orderedSeasons: SYNTHETIC_TEST_SEASONS,
      marketCriteria: {
        market: "Guntur",
        commodity: "Red Chilli (Dry)",
        variety: "Teja",
        grade: "UNSPECIFIED"
      }
    });
    expect(backtest.length).toBe(1);

    const imported = validateMarketRows([
      {
        source: "AGMARKNET",
        market: "Guntur AMC",
        commodity: "Dry Chilli",
        variety: "Teja",
        unit: "Rs/Quintal",
        date: "2026-12-26",
        minPrice: 12000,
        modalPrice: 14000,
        maxPrice: 15000
      },
      {
        source: "AGMARKNET",
        market: "Guntur",
        commodity: "Green Chilli",
        variety: "Teja",
        unit: "Rs/Quintal",
        date: "2026-12-26",
        minPrice: 5000,
        modalPrice: 4000, // invalid min > modal
        maxPrice: 6000
      }
    ]);
    expect(imported.validObservations.length).toBe(1);
    expect(imported.validObservations[0].grade).toBe("UNSPECIFIED");
    expect(imported.quarantined.length).toBe(1);
  });

  it("6. Measurement conflict & Page 6 wet-basis math + expired weather guard", () => {
    const checkTable = (initialPct: number, expectedPct: number) => {
      const est = evaluateDryingSeries({
        seriesId: "t1",
        lotId: "l1",
        trayLabel: "A1",
        initialMoisturePct: initialPct,
        initialMoistureMethod: "meter",
        readings: [
          {
            readingId: "r1",
            seriesId: "t1",
            deviceEventId: "d1",
            capturedAtUtc: "2026-12-25T04:00:00Z",
            serverReceivedAtUtc: "2026-12-25T04:00:01Z",
            trayTareGrams: 400,
            grossGrams: 1400,
            netGrams: 1000,
            observationNote: "start"
          },
          {
            readingId: "r2",
            seriesId: "t1",
            deviceEventId: "d2",
            capturedAtUtc: "2026-12-27T04:00:00Z",
            serverReceivedAtUtc: "2026-12-27T04:00:01Z",
            trayTareGrams: 400,
            grossGrams: 685,
            netGrams: 285,
            observationNote: "end"
          }
        ]
      });
      expect(est.status).toBe("valid_estimate");
      expect(est.estimatedMoisturePct).toBe(expectedPct);
      expect(est.isFoodSafetyProof).toBe(false);
      expect(est.aflatoxinTested).toBe(false);
    };

    checkTable(74, 8.77);
    checkTable(75, 12.28);
    checkTable(76, 15.79);

    // Sample swap suspends estimate
    const swapped = evaluateDryingSeries({
      seriesId: "t2",
      lotId: "l1",
      trayLabel: "A2",
      initialMoisturePct: 75,
      initialMoistureMethod: "meter",
      readings: [
        {
          readingId: "r1",
          seriesId: "t2",
          deviceEventId: "d1",
          capturedAtUtc: "2026-12-25T04:00:00Z",
          serverReceivedAtUtc: "2026-12-25T04:00:01Z",
          trayTareGrams: 400,
          grossGrams: 1400,
          netGrams: 1000,
          observationNote: "start",
          sampleSwapped: true
        }
      ]
    });
    expect(swapped.status).toBe("suspended_conflict");
    expect(swapped.estimatedMoisturePct).toBeNull();

    // Dry solids exceeding current net weight rejects estimate
    const impossibleWeight = evaluateDryingSeries({
      seriesId: "t3",
      lotId: "l1",
      trayLabel: "A3",
      initialMoisturePct: 70, // 300g dry solids
      initialMoistureMethod: "meter",
      readings: [
        {
          readingId: "r1",
          seriesId: "t3",
          deviceEventId: "d1",
          capturedAtUtc: "2026-12-25T04:00:00Z",
          serverReceivedAtUtc: "2026-12-25T04:00:01Z",
          trayTareGrams: 400,
          grossGrams: 1400,
          netGrams: 1000,
          observationNote: "start"
        },
        {
          readingId: "r2",
          seriesId: "t3",
          deviceEventId: "d2",
          capturedAtUtc: "2026-12-27T04:00:00Z",
          serverReceivedAtUtc: "2026-12-27T04:00:01Z",
          trayTareGrams: 400,
          grossGrams: 650,
          netGrams: 250, // < 300g solids
          observationNote: "end"
        }
      ]
    });
    expect(impossibleWeight.status).toBe("rejected_solids_exceed_weight");
    expect(impossibleWeight.estimatedMoisturePct).toBeNull();

    // Expired forecast never turns into 0% rain
    const expiredWeather = evaluateWeatherAdvisory(
      [
        {
          hourUtc: "2026-12-28T06:00:00Z",
          hourIst: "28 Dec, 11:30 am IST",
          precipitationMm: 0,
          rainProbabilityPct: 0,
          modelUpdatedUtc: "2026-12-27T00:00:00Z",
          expiresAtUtc: "2026-12-27T12:00:00Z"
        }
      ],
      "2026-12-28T01:00:00Z",
      30
    );
    expect(expiredWeather.status).toBe("unavailable_expired");
    expect(expiredWeather.maxRainProbabilityPct).toBeNull();
  });

  it("7 & 8. Inventory conservation, duplicate idempotency, and concurrent sale rejection", () => {
    const start = { ...SIXTY_BAG_INVENTORY_FIXTURE };
    assertBagConservation(start);

    // First sale of 40 bags at revision 1 succeeds
    const res1 = applyStockEvent({
      state: start,
      event: {
        lotId: start.lotId,
        expectedRevision: 1,
        idempotencyKey: "sale-40-a",
        actorId: "farmer-demo-1",
        eventType: "SALE",
        bagDelta: 40,
        netGramsDelta: 1_600_000
      },
      payloadHash: "hash-a"
    });
    expect(res1.replayed).toBe(false);
    expect(res1.nextState.revision).toBe(2);
    expect(res1.nextState.freeBags).toBe(20);
    expect(res1.nextState.soldBags).toBe(40);
    assertBagConservation(res1.nextState);

    // Concurrent second request expecting revision 1 for 40 bags fails with REVISION_CONFLICT
    expect(() =>
      applyStockEvent({
        state: res1.nextState,
        event: {
          lotId: start.lotId,
          expectedRevision: 1,
          idempotencyKey: "sale-40-b",
          actorId: "farmer-demo-1",
          eventType: "SALE",
          bagDelta: 40,
          netGramsDelta: 1_600_000
        },
        payloadHash: "hash-b"
      })
    ).toThrowError(InventoryError);
  });

  it("Tenfold unit jump guard flags 10x input changes & kg/qtl confusion", () => {
    expect(detectTenfoldUnitJump(140, 1400, "per_kg").flagged).toBe(true);
    expect(detectTenfoldUnitJump(14000, 1400, "per_qtl").flagged).toBe(true);
    expect(detectTenfoldUnitJump(14000, 14500, "per_qtl").flagged).toBe(false);
  });
});
