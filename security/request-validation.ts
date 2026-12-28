import crypto from "crypto";
import { z } from "zod";
import { SecurityError } from "./security-errors";

export const ALLOWED_EXTERNAL_HOSTS = new Set([
  "api.data.gov.in",
  "api.open-meteo.com",
  "api.frankfurter.app"
]);

export function validateHTTPMethod(
  request: Request,
  allowedMethods: readonly string[]
): void {
  if (!allowedMethods.includes(request.method.toUpperCase())) {
    throw new SecurityError(
      "VALIDATION_ERROR",
      405,
      `Method ${request.method} is not allowed.`
    );
  }
}

export function validateContentType(
  request: Request,
  expectedPrefix = "application/json"
): void {
  const ct = request.headers.get("content-type") ?? "";
  if (!ct.toLowerCase().startsWith(expectedPrefix)) {
    throw new SecurityError(
      "UNSUPPORTED_MEDIA_TYPE",
      415,
      `Expected Content-Type ${expectedPrefix}.`
    );
  }
}

export async function validateRequestSize(
  request: Request,
  maxBytes = 128 * 1024
): Promise<string> {
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > maxBytes) {
    throw new SecurityError("PAYLOAD_TOO_LARGE", 413, "Request payload too large.");
  }
  const text = await request.text();
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    throw new SecurityError("PAYLOAD_TOO_LARGE", 413, "Request payload too large.");
  }
  return text;
}

export function validateRequestSchema<T extends z.ZodTypeAny>(
  schema: T,
  rawJsonText: string
): z.infer<T> {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJsonText);
  } catch {
    throw new SecurityError("VALIDATION_ERROR", 400, "Malformed JSON payload.");
  }
  const res = schema.safeParse(parsedJson);
  if (!res.success) {
    throw new SecurityError(
      "VALIDATION_ERROR",
      400,
      "Input validation failed: check required fields and numeric ranges."
    );
  }
  return res.data;
}

export function validatePagination(
  pageParam: string | null,
  limitParam: string | null,
  maxLimit = 100
): { page: number; limit: number } {
  const page = Math.max(1, Math.min(1000, Math.floor(Number(pageParam ?? 1) || 1)));
  const limit = Math.max(
    1,
    Math.min(maxLimit, Math.floor(Number(limitParam ?? 50) || 50))
  );
  return { page, limit };
}

/**
 * SSRF protection: require HTTPS and allowlisted external hostnames, blocking localhost/private IPs.
 */
export function validateExternalURL(urlStr: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch {
    throw new SecurityError("SSRF_BLOCKED", 400, "Invalid external URL.");
  }
  if (parsed.protocol !== "https:") {
    throw new SecurityError("SSRF_BLOCKED", 403, "Only HTTPS external URLs are permitted.");
  }
  if (!ALLOWED_EXTERNAL_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new SecurityError(
      "SSRF_BLOCKED",
      403,
      `External host ${parsed.hostname} is not on the allowlist.`
    );
  }
  return parsed;
}

export function verifyWebhookSignature(params: {
  payload: string;
  signatureHeader: string | null;
  secret: string;
}): void {
  if (!params.signatureHeader) {
    throw new SecurityError("INVALID_CREDENTIALS", 401, "Missing webhook signature.");
  }
  const expected = crypto
    .createHmac("sha256", params.secret)
    .update(params.payload, "utf8")
    .digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(params.signatureHeader.replace(/^sha256=/, ""), "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new SecurityError("INVALID_CREDENTIALS", 401, "Invalid webhook signature.");
  }
}

const seenNonces = new Map<string, number>();

export function preventReplayAttack(
  nonce: string,
  timestampMs: number,
  windowMs = 5 * 60_000
): void {
  const now = Date.now();
  if (Math.abs(now - timestampMs) > windowMs) {
    throw new SecurityError("REPLAY_DETECTED", 409, "Request timestamp outside allowed window.");
  }
  if (seenNonces.has(nonce)) {
    throw new SecurityError("REPLAY_DETECTED", 409, "Duplicate request nonce detected.");
  }
  seenNonces.set(nonce, now + windowMs);
  for (const [k, exp] of seenNonces.entries()) {
    if (exp <= now) seenNonces.delete(k);
  }
}

export async function enforceRequestTimeout<T>(
  promise: Promise<T>,
  timeoutMs = 5000
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new SecurityError("RATE_LIMIT_EXCEEDED", 504, "Upstream request timed out."));
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
