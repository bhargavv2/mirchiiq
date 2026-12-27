import { NextResponse } from "next/server";
import { z } from "zod";
import { runApiPipeline } from "@/lib/apiPipeline";
import { requestPhoneOtp } from "@/security";

const OtpRequestSchema = z.object({
  phone: z.string().min(10).max(20)
});

export async function POST(request: Request) {
  return runApiPipeline({
    request,
    allowedMethods: ["POST"],
    rateLimitEndpoint: "otp",
    schema: OtpRequestSchema,
    handler: async ({ actor, body }) => {
      const smsEndpoint = process.env.SMS_OTP_PROVIDER_URL;
      const smsKey = process.env.SMS_OTP_API_KEY;
      const isProd = process.env.NODE_ENV === "production";

      if (isProd && (!smsEndpoint || !smsKey)) {
        return NextResponse.json(
          {
            error:
              "SMS OTP provider is not configured on this deployment. Sign in with your verified Email & Password or configure SMS_OTP_PROVIDER_URL.",
            code: "OTP_PROVIDER_NOT_CONFIGURED"
          },
          { status: 503 }
        );
      }

      const { maskedPhone, otpCode, expiresInSeconds } = requestPhoneOtp({
        phone: body.phone,
        clientIp: actor.clientIp
      });

      if (smsEndpoint && smsKey) {
        const res = await fetch(smsEndpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${smsKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ to: body.phone, code: otpCode })
        });
        if (!res.ok) {
          return NextResponse.json(
            { error: "Failed to dispatch SMS OTP.", code: "SMS_DELIVERY_FAILED" },
            { status: 502 }
          );
        }
        return NextResponse.json({
          sent: true,
          maskedPhone,
          expiresInSeconds
        });
      }

      // Local development & automated test mode only (never reachable when NODE_ENV === 'production')
      return NextResponse.json({
        sent: true,
        maskedPhone,
        expiresInSeconds,
        devPreviewOtp: otpCode
      });
    }
  });
}
