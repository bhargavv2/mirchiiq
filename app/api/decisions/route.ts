import { NextResponse } from "next/server";
import { z } from "zod";
import {
  HoldTheHeatInput,
  recordDecisionVersion,
  runDecisionScience,
  SYNTHETIC_TEST_SEASONS,
  verifyDecisionResult
} from "@/domain";
import { runApiPipeline } from "@/lib/apiPipeline";
import { mirchiStore } from "@/lib/dataStore";
import { SecurityError, writeAuditEvent } from "@/security";

const DecisionRequestSchema = z.object({
  lotId: z.string().min(1).max(120).optional(),
  seed: z.number().int().min(1).max(2_147_483_647).optional(),
  useSyntheticSeasonsForDemo: z.boolean().optional(),
  maxDeadlineMissRate: z.number().min(0).max(1).optional(),
  claimedBrowserResult: z
    .object({
      sellAllTodayNetPaise: z.number().optional(),
      smallestFeasibleBags: z.number().nullable().optional(),
      inputDigest: z.string().optional()
    })
    .optional(),
  input: z.object({
    lot: z.object({
      lotId: z.string().min(1),
      alias: z.string().min(1),
      variety: z.string().min(1),
      cropYear: z.number().int().min(2000).max(2100),
      cropStatus: z.enum(["new_crop", "stored_stock"]),
      grade: z.string().min(1),
      stalkStatus: z.enum(["with_stalk", "without_stalk"]),
      bagCount: z.number().int().min(1).max(10_000),
      netGramsPerBag: z.number().int().min(1_000).max(200_000)
    }),
    offer: z.object({
      quoteUnit: z.enum(["per_kg", "per_qtl"]),
      enteredQuotePaise: z.number().int().positive(),
      pricePerQtlPaise: z.number().int().positive(),
      saleDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      settlementDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
      settlementUncertain: z.boolean().optional(),
      commissionBps: z.number().int().min(0).max(5000),
      handlingPaisePerBag: z.number().int().min(0).max(1_000_000),
      fixedSaleChargesPaise: z.number().int().min(0).max(100_000_000),
      moistureCutBps: z.number().int().min(0).max(5000).optional()
    }),
    tariff: z.object({
      tariffId: z.string().min(1),
      facilityName: z.string().min(1),
      billingMode: z.enum([
        "upfront_per_retained_bag",
        "at_withdrawal_per_retained_bag",
        "split_prepaid_and_withdrawal"
      ]),
      ratePaisePerBag: z.number().int().min(0),
      prepaidPaisePerBag: z.number().int().min(0).optional(),
      withdrawalPaisePerBag: z.number().int().min(0).optional(),
      additionalCarryingPaisePerBag: z.number().int().min(0).optional(),
      weightBandMinGrams: z.number().int().positive(),
      weightBandMaxGrams: z.number().int().positive(),
      billingPeriodDays: z.number().int().positive(),
      includedServices: z.array(z.string()),
      effectiveFrom: z.string(),
      effectiveUntil: z.string().nullable(),
      source: z.string()
    }),
    obligations: z.array(
      z.object({
        obligationId: z.string().min(1),
        label: z.string().min(1),
        amountDuePaise: z.number().int().min(0),
        dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
      })
    ),
    availableCashPaise: z.number().int().min(0),
    futureWeightLossBps: z.number().int().min(0).max(5000),
    futureQualityDeductionBps: z.number().int().min(0).max(5000).optional(),
    futureFixedChargesPaise: z.number().int().min(0).optional(),
    credit: z.any().optional()
  })
});

export async function POST(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["POST"],
    rateLimitEndpoint: "decision_report",
    schema: DecisionRequestSchema,
    handler: async ({ actor, body }) => {
      if (body.lotId && body.lotId !== "demo-lot-60-teja") {
        const allowed = actor.actorId
          ? await mirchiStore.canActorAccessLotAsync(
              body.lotId,
              actor.actorId,
              "decision_assist"
            )
          : false;
        if (!allowed) {
          throw new SecurityError("FORBIDDEN", 403, "Access denied to private lot.");
        }
      }

      const input = body.input as HoldTheHeatInput;
      const { trustedResult, tampered } = verifyDecisionResult(
        input,
        body.claimedBrowserResult ?? null
      );

      if (tampered) {
        writeAuditEvent({
          actorId: actor.actorId ?? "guest",
          action: "BROWSER_DECISION_MISMATCH",
          resourceType: "decision",
          resourceId: input.lot.lotId,
          outcome: "allow",
          reasonCode: "SERVER_RECOMPUTED_OVERRIDE",
          severity: "high"
        });
      }

      const integrityRecord = recordDecisionVersion({
        input,
        marketDataVersion: "mkt-snapshot-v1",
        storageTariffVersion: input.tariff.tariffId,
        simulationSeed: body.seed ?? 20261228,
        dataFreshness: body.lotId === "demo-lot-60-teja" ? "synthetic_demo" : "stale_fallback"
      });

      const seasons = body.useSyntheticSeasonsForDemo ? SYNTHETIC_TEST_SEASONS : [];
      const decisionScience = runDecisionScience({
        input,
        seasons,
        marketCriteria: {
          market: "Guntur",
          commodity: "Red Chilli (Dry)",
          variety: input.lot.variety,
          grade: input.lot.grade
        },
        seed: body.seed ?? 20261228,
        maxDeadlineMissRate: body.maxDeadlineMissRate ?? 0
      });

      return NextResponse.json({
        holdTheHeat: trustedResult,
        decisionScience,
        integrityRecord: {
          decisionId: integrityRecord.decisionId,
          resultHash: integrityRecord.resultHash,
          integritySignature: integrityRecord.integritySignature,
          algorithmVersion: integrityRecord.algorithmVersion,
          calculationTimestamp: integrityRecord.calculationTimestamp,
          dataFreshness: integrityRecord.dataFreshness
        },
        browserClaimOverridden: tampered,
        assumptions: {
          creditEnabled: Boolean(input.credit?.enabled),
          futureWeightLossBps: input.futureWeightLossBps,
          billingMode: input.tariff.billingMode
        },
        exclusions: decisionScience.exclusions
      });
    }
  });
}
