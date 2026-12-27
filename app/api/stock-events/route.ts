import { NextResponse } from "next/server";
import { z } from "zod";
import { InventoryError } from "@/domain";
import { runApiPipeline } from "@/lib/apiPipeline";
import { mirchiStore } from "@/lib/dataStore";
import { SecurityError } from "@/security";

const StockEventSchema = z.object({
  lotId: z.string().min(1).max(120),
  expectedRevision: z.number().int().min(1),
  idempotencyKey: z.string().min(1).max(120),
  eventType: z.enum([
    "RECEIPT",
    "TRANSFER_TO_STORAGE",
    "PLEDGE",
    "RELEASE_PLEDGE",
    "SALE",
    "LOSS_OR_REMOVAL",
    "REPACK_SPLIT"
  ]),
  bagDelta: z.number().int().min(0).max(10_000),
  netGramsDelta: z.number().int().min(0).max(100_000_000),
  note: z.string().max(300).optional()
});

export async function POST(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["POST"],
    rateLimitEndpoint: "general_api",
    requireAuth: true,
    schema: StockEventSchema,
    handler: async ({ actor, body }) => {
      const actorId = actor.actorId!;
      const allowed = await mirchiStore.canActorAccessLotAsync(
        body.lotId,
        actorId,
        "decision_assist"
      );
      if (!allowed) {
        throw new SecurityError("FORBIDDEN", 403, "Not authorized for this lot.");
      }
      try {
        const result = await mirchiStore.commitStockEventAsync({ ...body, actorId });
        return NextResponse.json(result, { status: 200 });
      } catch (err) {
        if (err instanceof InventoryError) {
          return NextResponse.json(
            { error: err.message, code: err.code },
            { status: 409 }
          );
        }
        throw err;
      }
    }
  });
}
