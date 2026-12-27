import { NextResponse } from "next/server";
import { z } from "zod";
import { runApiPipeline } from "@/lib/apiPipeline";
import { mirchiStore } from "@/lib/dataStore";
import { sanitizeUserText, SecurityError } from "@/security";

const ReadingSchema = z.object({
  lotId: z.string().min(1).max(120),
  seriesId: z.string().min(1).max(120).default("default-series"),
  deviceEventId: z.string().min(1).max(120),
  capturedAtUtc: z.string().min(10).max(40),
  trayTareGrams: z.number().int().min(0).max(50_000),
  grossGrams: z.number().int().min(1).max(100_000),
  netGrams: z.number().int().min(0).max(100_000),
  meterMoisturePct: z.number().min(0).max(99).nullable().optional(),
  observationNote: z.string().max(400).optional(),
  spillLogged: z.boolean().optional(),
  rewettingLogged: z.boolean().optional(),
  sampleSwapped: z.boolean().optional(),
  materialRemoved: z.boolean().optional(),
  correctionOfReadingId: z.string().nullable().optional()
});

export async function POST(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["POST"],
    rateLimitEndpoint: "general_api",
    requireAuth: true,
    schema: ReadingSchema,
    handler: ({ actor, body }) => {
      const actorId = actor.actorId!;
      if (!mirchiStore.canActorAccessLot(body.lotId, actorId, "drying_log")) {
        throw new SecurityError("FORBIDDEN", 403, "Not authorized for drying log.");
      }

      const result = mirchiStore.appendDryingReading(body.lotId, actorId, {
        seriesId: body.seriesId,
        deviceEventId: body.deviceEventId,
        capturedAtUtc: body.capturedAtUtc,
        trayTareGrams: body.trayTareGrams,
        grossGrams: body.grossGrams,
        netGrams: body.netGrams,
        meterMoisturePct: body.meterMoisturePct ?? null,
        observationNote: sanitizeUserText(body.observationNote ?? ""),
        spillLogged: Boolean(body.spillLogged),
        rewettingLogged: Boolean(body.rewettingLogged),
        sampleSwapped: Boolean(body.sampleSwapped),
        materialRemoved: Boolean(body.materialRemoved),
        correctionOfReadingId: body.correctionOfReadingId ?? null
      });

      return NextResponse.json(result, { status: 201 });
    }
  });
}
