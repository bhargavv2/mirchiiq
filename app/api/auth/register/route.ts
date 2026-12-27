import { NextResponse } from "next/server";
import { z } from "zod";
import { runApiPipeline } from "@/lib/apiPipeline";
import { registerUser, verifyIdentity } from "@/security";

const RegisterSchema = z.object({
  identifier: z.string().min(3).max(160),
  password: z.string().min(1).max(256),
  requestedRole: z
    .enum(["platform_admin", "fpo_admin", "cold_storage_operator", "farmer", "public_buyer"])
    .optional(),
  autoVerifyForDemo: z.boolean().optional()
});

export async function POST(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["POST"],
    rateLimitEndpoint: "login",
    schema: RegisterSchema,
    handler: ({ body }) => {
      const { userId, verificationToken } = registerUser({
        identifier: body.identifier,
        password: body.password,
        requestedRole: body.requestedRole
      });
      if (body.autoVerifyForDemo && process.env.NODE_ENV !== "production") {
        verifyIdentity(verificationToken);
      }
      return NextResponse.json(
        {
          userId,
          verified: Boolean(body.autoVerifyForDemo && process.env.NODE_ENV !== "production"),
          message: "Account registered. Identity verification required before login."
        },
        { status: 201 }
      );
    }
  });
}
