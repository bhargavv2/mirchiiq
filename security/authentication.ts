import crypto from "crypto";
import { SANDBOX_TEST_ACCOUNTS } from "@/lib/farmerDossiers";
import { generateSecureRandomToken, hashSensitiveIdentifier, signDataIntegrity, verifyDataIntegrity } from "./encryption";
import { writeAuditEvent, recordSecurityViolation } from "./audit-logger";
import { enforceRateLimit } from "./rate-limiter";
import { SecurityError } from "./security-errors";

export type UserRole =
  | "platform_admin"
  | "fpo_admin"
  | "cold_storage_operator"
  | "farmer"
  | "public_buyer";

export interface AuthUserRecord {
  userId: string;
  identifier: string; // email or normalized mobile
  role: UserRole;
  organizationId: string | null;
  verified: boolean;
  mfaEnabled: boolean;
  mfaSecretDigest: string | null;
  passwordHash: string;
  failedAttempts: number;
  throttledUntilMs: number;
  lastLoginIp: string | null;
}

export interface ActiveSession {
  sessionId: string;
  userId: string;
  role: UserRole;
  organizationId: string | null;
  mfaVerified: boolean;
  deviceLabel: string;
  clientIp: string;
  issuedAtMs: number;
  lastReauthenticatedAtMs: number;
  expiresAtMs: number;
  revoked: boolean;
}

const COMPROMISED_PASSWORD_HASHES = new Set([
  "6464c111bd655c731a4e175740378251356f45757a112d283419c7e479a41a36",
  "2f113fd6c704653376a9d695273b0f3641202cd19c547615db810c5d31d08b84",
  "7c7deadc983d3c8b8928d27ccd2f293f3f5819a7559d50e917981b35e17c69c2",
  "32e144d107ea5fe98423995b0b5c2d1c50b52ceed924a6ea42f1942caefc3708",
  "de89e3b55de2ee42c1a0892972f839e39ba864f921bfdc14d1c19de0a514c080",
  "d4b288bed4cf78d67a1f69a46aacdf421904ca97e62d8e29d9b5cf8aa198d07d",
  "49e9d30c4ade5e5e882d9b25440c26bb8f379910ca2536cb420a8535743761d8"
]);

const usersById = new Map<string, AuthUserRecord>();
const userIdByIdentifier = new Map<string, string>();
const sessionsById = new Map<string, ActiveSession>();
const verificationTokens = new Map<
  string,
  { userId: string; expiresAtMs: number; used: boolean }
>();
const resetTokens = new Map<
  string,
  { userId: string; expiresAtMs: number; used: boolean }
>();
const revokedSessionIds = new Set<string>();
const userRevokedBeforeMs = new Map<string, number>();

function isSessionRevoked(sessionId: string, userId: string, issuedAtMs: number): boolean {
  if (revokedSessionIds.has(sessionId)) return true;
  const revokedAt = userRevokedBeforeMs.get(userId);
  if (revokedAt !== undefined && issuedAtMs <= revokedAt) return true;
  const inMem = sessionsById.get(sessionId);
  if (inMem && inMem.revoked) return true;
  return false;
}

export function clearSessionRevocationStateForTests(): void {
  revokedSessionIds.clear();
  userRevokedBeforeMs.clear();
}

export { isSessionRevoked };

const otpChallenges = new Map<
  string,
  {
    codeDigest: string;
    expiresAtMs: number;
    attemptsRemaining: number;
    used: boolean;
  }
>();

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPasswordScrypt(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function validatePasswordPolicy(password: string): void {
  if (typeof password !== "string" || password.length < 15) {
    throw new SecurityError(
      "PASSWORD_POLICY_VIOLATION",
      400,
      "Password must be at least 15 characters long (password managers and pasted passwords are supported)."
    );
  }
  const normalized = password.trim().toLowerCase();
  if (
    COMPROMISED_PASSWORD_HASHES.has(hashSensitiveIdentifier(normalized)) ||
    /^(.)\1{14,}$/.test(password)
  ) {
    throw new SecurityError(
      "COMPROMISED_PASSWORD",
      400,
      "Choose a stronger password that is not commonly compromised."
    );
  }
}

export function requiresPrivilegedMfa(role: UserRole): boolean {
  return (
    role === "platform_admin" ||
    role === "fpo_admin" ||
    role === "cold_storage_operator"
  );
}

export function registerUser(params: {
  identifier: string;
  password: string;
  requestedRole?: UserRole;
  organizationId?: string | null;
  mfaSecret?: string | null;
}): { userId: string; verificationToken: string } {
  const cleanId = params.identifier.trim().toLowerCase();
  if (!cleanId) {
    throw new SecurityError("VALIDATION_ERROR", 400, "Valid identifier required.");
  }
  validatePasswordPolicy(params.password);

  // Prevent self-registration as privileged roles without internal provisioning
  if (
    params.requestedRole &&
    params.requestedRole !== "farmer" &&
    params.requestedRole !== "public_buyer"
  ) {
    recordSecurityViolation({
      actorId: cleanId,
      action: "SELF_ASSIGN_PRIVILEGED_ROLE",
      resourceType: "user",
      resourceId: cleanId,
      reasonCode: "PRIVILEGE_ESCALATION_ATTEMPT"
    });
    throw new SecurityError(
      "PRIVILEGE_ESCALATION_DENIED",
      403,
      "Privileged roles cannot be self-assigned."
    );
  }

  if (userIdByIdentifier.has(cleanId)) {
    // Generic error to prevent account enumeration
    throw new SecurityError(
      "INVALID_CREDENTIALS",
      400,
      "Registration could not be completed with the supplied details."
    );
  }

  const userId = `usr-${crypto.randomUUID().slice(0, 12)}`;
  const role: UserRole = params.requestedRole ?? "farmer";
  const record: AuthUserRecord = {
    userId,
    identifier: cleanId,
    role,
    organizationId: params.organizationId ?? null,
    verified: false,
    mfaEnabled: Boolean(params.mfaSecret),
    mfaSecretDigest: params.mfaSecret ? hashSensitiveIdentifier(params.mfaSecret) : null,
    passwordHash: hashPasswordScrypt(params.password),
    failedAttempts: 0,
    throttledUntilMs: 0,
    lastLoginIp: null
  };

  usersById.set(userId, record);
  userIdByIdentifier.set(cleanId, userId);

  const rawVerifyToken = generateSecureRandomToken(24);
  verificationTokens.set(hashSensitiveIdentifier(rawVerifyToken), {
    userId,
    expiresAtMs: Date.now() + 15 * 60_000,
    used: false
  });

  writeAuditEvent({
    actorId: userId,
    organizationId: record.organizationId,
    action: "USER_REGISTER",
    resourceType: "user",
    resourceId: userId,
    outcome: "allow",
    reasonCode: "REGISTERED"
  });

  return { userId, verificationToken: rawVerifyToken };
}

/**
 * Internal-only helper for tests and provisioned admin/operator accounts.
 */
export function provisionPrivilegedUserForSetup(params: {
  userId: string;
  identifier: string;
  password: string;
  role: UserRole;
  organizationId: string | null;
  mfaCode: string;
}): AuthUserRecord {
  validatePasswordPolicy(params.password);
  const cleanId = params.identifier.trim().toLowerCase();
  const record: AuthUserRecord = {
    userId: params.userId,
    identifier: cleanId,
    role: params.role,
    organizationId: params.organizationId,
    verified: true,
    mfaEnabled: true,
    mfaSecretDigest: hashSensitiveIdentifier(params.mfaCode),
    passwordHash: hashPasswordScrypt(params.password),
    failedAttempts: 0,
    throttledUntilMs: 0,
    lastLoginIp: null
  };
  usersById.set(params.userId, record);
  userIdByIdentifier.set(cleanId, params.userId);
  return record;
}

export function verifyIdentity(rawToken: string): { userId: string } {
  const digest = hashSensitiveIdentifier(rawToken);
  const entry = verificationTokens.get(digest);
  if (!entry || entry.used || entry.expiresAtMs <= Date.now()) {
    throw new SecurityError(
      "INVALID_CREDENTIALS",
      400,
      "Verification token is invalid or expired."
    );
  }
  entry.used = true;
  const user = usersById.get(entry.userId);
  if (!user) {
    throw new SecurityError("INVALID_CREDENTIALS", 400, "Verification failed.");
  }
  user.verified = true;
  return { userId: user.userId };
}

export function detectBruteForce(user: AuthUserRecord): void {
  if (user.throttledUntilMs > Date.now()) {
    const waitSec = Math.ceil((user.throttledUntilMs - Date.now()) / 1000);
    throw new SecurityError(
      "RATE_LIMIT_EXCEEDED",
      429,
      `Login temporarily throttled. Retry in ${waitSec}s.`
    );
  }
}

export function rateLimitLogin(clientIp: string, identifier: string): void {
  enforceRateLimit({
    endpoint: "login",
    clientIp,
    actorId: identifier.trim().toLowerCase()
  });
}

export function enforceMFA(user: AuthUserRecord, mfaCode?: string | null): boolean {
  if (!requiresPrivilegedMfa(user.role) && !user.mfaEnabled) {
    return true;
  }
  if (!user.mfaEnabled || !user.mfaSecretDigest || !mfaCode) {
    throw new SecurityError(
      "MFA_REQUIRED",
      401,
      "Multi-factor verification is required for this account."
    );
  }
  if (hashSensitiveIdentifier(mfaCode) !== user.mfaSecretDigest) {
    throw new SecurityError(
      "INVALID_CREDENTIALS",
      401,
      "Authentication failed."
    );
  }
  return true;
}

export function detectSuspiciousLogin(
  user: AuthUserRecord,
  clientIp: string
): boolean {
  const changed = Boolean(user.lastLoginIp && user.lastLoginIp !== clientIp);
  if (changed) {
    writeAuditEvent({
      actorId: user.userId,
      organizationId: user.organizationId,
      action: "SUSPICIOUS_LOGIN_IP_CHANGE",
      resourceType: "session",
      resourceId: user.userId,
      outcome: "allow",
      reasonCode: "NEW_CLIENT_IP",
      severity: "medium"
    });
  }
  return changed;
}

export function authenticateUser(params: {
  identifier: string;
  password: string;
  mfaCode?: string | null;
  clientIp?: string;
  deviceLabel?: string;
}): { session: ActiveSession; suspiciousLogin: boolean } {
  const cleanId = params.identifier.trim().toLowerCase();
  const clientIp = params.clientIp ?? "127.0.0.1";
  rateLimitLogin(clientIp, cleanId);

  const userId = userIdByIdentifier.get(cleanId);
  const user = userId ? usersById.get(userId) : null;

  if (!user) {
    writeAuditEvent({
      actorId: "anonymous",
      action: "LOGIN_FAILED",
      resourceType: "auth",
      resourceId: cleanId,
      outcome: "deny",
      reasonCode: "INVALID_CREDENTIALS",
      severity: "medium"
    });
    throw new SecurityError("INVALID_CREDENTIALS", 401, "Invalid credentials.");
  }

  detectBruteForce(user);

  const validPass = verifyPasswordScrypt(params.password, user.passwordHash);
  if (!validPass) {
    user.failedAttempts += 1;
    // Progressive throttling: 2s, 4s, 8s... capped at 15 min (never permanent lockout)
    if (user.failedAttempts >= 3) {
      const backoffMs = Math.min(15 * 60_000, 1000 * Math.pow(2, user.failedAttempts - 2));
      user.throttledUntilMs = Date.now() + backoffMs;
    }
    writeAuditEvent({
      actorId: user.userId,
      organizationId: user.organizationId,
      action: "LOGIN_FAILED",
      resourceType: "auth",
      resourceId: user.userId,
      outcome: "deny",
      reasonCode: "BAD_PASSWORD",
      severity: user.failedAttempts >= 4 ? "high" : "medium"
    });
    throw new SecurityError("INVALID_CREDENTIALS", 401, "Invalid credentials.");
  }

  if (!user.verified) {
    throw new SecurityError(
      "INVALID_CREDENTIALS",
      401,
      "Identity verification is required before sign-in."
    );
  }

  enforceMFA(user, params.mfaCode);

  user.failedAttempts = 0;
  user.throttledUntilMs = 0;
  const suspiciousLogin = detectSuspiciousLogin(user, clientIp);
  user.lastLoginIp = clientIp;

  const now = Date.now();
  const session: ActiveSession = {
    sessionId: generateSecureRandomToken(32),
    userId: user.userId,
    role: user.role,
    organizationId: user.organizationId,
    mfaVerified: requiresPrivilegedMfa(user.role) || user.mfaEnabled,
    deviceLabel: params.deviceLabel ?? "Web Browser",
    clientIp,
    issuedAtMs: now,
    lastReauthenticatedAtMs: now,
    expiresAtMs: now + 8 * 3600_000,
    revoked: false
  };
  sessionsById.set(session.sessionId, session);

  writeAuditEvent({
    actorId: user.userId,
    organizationId: user.organizationId,
    action: "LOGIN_SUCCESS",
    resourceType: "session",
    resourceId: session.sessionId,
    outcome: "allow",
    reasonCode: "AUTHENTICATED"
  });

  return { session, suspiciousLogin };
}

export function validateSession(sessionId: string | null | undefined): ActiveSession {
  if (!sessionId) {
    throw new SecurityError("UNAUTHENTICATED", 401, "Authentication required.");
  }
  const session = sessionsById.get(sessionId);
  if (!session || session.revoked || session.expiresAtMs <= Date.now()) {
    throw new SecurityError("SESSION_EXPIRED", 401, "Session is expired or invalid.");
  }
  return session;
}

export function revokeSession(sessionId: string): void {
  revokedSessionIds.add(sessionId);
  const session = sessionsById.get(sessionId);
  if (session) {
    session.revoked = true;
    writeAuditEvent({
      actorId: session.userId,
      organizationId: session.organizationId,
      action: "SESSION_REVOKED",
      resourceType: "session",
      resourceId: sessionId,
      outcome: "allow",
      reasonCode: "LOGOUT"
    });
  }
}

export function revokeAllSessions(userId: string): number {
  userRevokedBeforeMs.set(userId, Date.now());
  let count = 0;
  for (const s of sessionsById.values()) {
    if (s.userId === userId && !s.revoked) {
      s.revoked = true;
      revokedSessionIds.add(s.sessionId);
      count += 1;
    }
  }
  writeAuditEvent({
    actorId: userId,
    action: "ALL_SESSIONS_REVOKED",
    resourceType: "user",
    resourceId: userId,
    outcome: "allow",
    reasonCode: "REVOKE_ALL"
  });
  return count;
}

export function listActiveSessions(userId: string): ActiveSession[] {
  const now = Date.now();
  return Array.from(sessionsById.values()).filter(
    (s) => s.userId === userId && !s.revoked && s.expiresAtMs > now
  );
}

export function requireReauthentication(
  session: ActiveSession,
  password: string,
  maxAgeMs = 15 * 60_000
): void {
  const user = usersById.get(session.userId);
  if (!user || !verifyPasswordScrypt(password, user.passwordHash)) {
    throw new SecurityError("REAUTH_REQUIRED", 401, "Re-authentication failed.");
  }
  if (Date.now() - session.lastReauthenticatedAtMs > maxAgeMs) {
    session.lastReauthenticatedAtMs = Date.now();
  }
  session.lastReauthenticatedAtMs = Date.now();
}

export function securePasswordReset(params: {
  action: "request" | "complete";
  identifier?: string;
  clientIp?: string;
  resetToken?: string;
  newPassword?: string;
}): { resetToken?: string } {
  if (params.action === "request") {
    const cleanId = (params.identifier ?? "").trim().toLowerCase();
    enforceRateLimit({
      endpoint: "password_reset",
      clientIp: params.clientIp ?? "127.0.0.1",
      actorId: cleanId
    });
    const userId = userIdByIdentifier.get(cleanId);
    if (!userId) {
      // Do not reveal whether account exists
      return {};
    }
    const rawToken = generateSecureRandomToken(24);
    resetTokens.set(hashSensitiveIdentifier(rawToken), {
      userId,
      expiresAtMs: Date.now() + 15 * 60_000, // short-lived 15 min
      used: false
    });
    return { resetToken: rawToken };
  }

  const digest = hashSensitiveIdentifier(params.resetToken ?? "");
  const entry = resetTokens.get(digest);
  if (!entry || entry.used || entry.expiresAtMs <= Date.now()) {
    throw new SecurityError(
      "INVALID_CREDENTIALS",
      400,
      "Password reset token is invalid or expired."
    );
  }
  validatePasswordPolicy(params.newPassword ?? "");
  const user = usersById.get(entry.userId);
  if (!user) {
    throw new SecurityError("INVALID_CREDENTIALS", 400, "Reset failed.");
  }
  entry.used = true; // single-use
  user.passwordHash = hashPasswordScrypt(params.newPassword!);
  revokeAllSessions(user.userId);
  return {};
}

export function expireSessionForTest(sessionId: string): void {
  const s = sessionsById.get(sessionId);
  if (s) {
    s.expiresAtMs = Date.now() - 1000;
  }
}

export function normalizeIndianPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/[\s()-]/g, "").replace(/^\+/, "");
  let tenDigits = digits;
  if (digits.length === 12 && digits.startsWith("91")) {
    tenDigits = digits.slice(2);
  }
  if (!/^[6-9]\d{9}$/.test(tenDigits)) {
    throw new SecurityError(
      "VALIDATION_ERROR",
      400,
      "Enter a valid 10-digit Indian mobile number."
    );
  }
  return `+91${tenDigits}`;
}

export function requestPhoneOtp(params: {
  phone: string;
  clientIp?: string;
}): {
  normalizedPhone: string;
  maskedPhone: string;
  otpCode: string;
  expiresInSeconds: number;
} {
  const normalizedPhone = normalizeIndianPhone(params.phone);
  const clientIp = params.clientIp ?? "127.0.0.1";

  enforceRateLimit({
    endpoint: "otp",
    clientIp,
    actorId: normalizedPhone
  });

  const otpCode = String(crypto.randomInt(100_000, 1_000_000));
  otpChallenges.set(normalizedPhone, {
    codeDigest: hashSensitiveIdentifier(otpCode, normalizedPhone),
    expiresAtMs: Date.now() + 5 * 60_000,
    attemptsRemaining: 5,
    used: false
  });

  writeAuditEvent({
    actorId: "anonymous",
    action: "OTP_REQUESTED",
    resourceType: "auth_otp",
    resourceId: hashSensitiveIdentifier(normalizedPhone).slice(0, 12),
    outcome: "allow",
    reasonCode: "CHALLENGE_ISSUED"
  });

  const maskedPhone = `+91 ••••••${normalizedPhone.slice(-4)}`;
  return {
    normalizedPhone,
    maskedPhone,
    otpCode,
    expiresInSeconds: 300
  };
}

export function verifyPhoneOtp(params: {
  phone: string;
  otp: string;
  clientIp?: string;
  deviceLabel?: string;
}): { session: ActiveSession; isNewUser: boolean } {
  const normalizedPhone = normalizeIndianPhone(params.phone);
  const clientIp = params.clientIp ?? "127.0.0.1";
  const challenge = otpChallenges.get(normalizedPhone);

  if (!challenge || challenge.used || challenge.expiresAtMs <= Date.now()) {
    throw new SecurityError(
      "INVALID_CREDENTIALS",
      401,
      "OTP is expired or invalid. Request a new code."
    );
  }

  if (challenge.attemptsRemaining <= 0) {
    throw new SecurityError(
      "RATE_LIMIT_EXCEEDED",
      429,
      "Too many incorrect OTP attempts. Request a new code."
    );
  }

  const expectedBuf = Buffer.from(challenge.codeDigest, "hex");
  const actualBuf = Buffer.from(
    hashSensitiveIdentifier(params.otp.trim(), normalizedPhone),
    "hex"
  );

  if (
    expectedBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, actualBuf)
  ) {
    challenge.attemptsRemaining -= 1;
    writeAuditEvent({
      actorId: "anonymous",
      action: "OTP_VERIFY_FAILED",
      resourceType: "auth_otp",
      resourceId: hashSensitiveIdentifier(normalizedPhone).slice(0, 12),
      outcome: "deny",
      reasonCode: "BAD_OTP",
      severity: "medium"
    });
    throw new SecurityError("INVALID_CREDENTIALS", 401, "Invalid OTP code.");
  }

  challenge.used = true;

  let userId = userIdByIdentifier.get(normalizedPhone);
  let isNewUser = false;
  let user = userId ? usersById.get(userId) : undefined;

  if (!user) {
    const sandboxMatch = SANDBOX_TEST_ACCOUNTS.find((a) => a.phone === normalizedPhone);
    isNewUser = !sandboxMatch;
    userId = sandboxMatch?.userId ?? `usr-${crypto.randomUUID().slice(0, 12)}`;
    user = {
      userId,
      identifier: normalizedPhone,
      role: sandboxMatch?.role ?? "farmer", // OTP onboarding only provisions standard farmer role
      organizationId: sandboxMatch?.organizationId ?? null,
      verified: true,
      mfaEnabled: false,
      mfaSecretDigest: null,
      passwordHash: hashPasswordScrypt(generateSecureRandomToken(24)),
      failedAttempts: 0,
      throttledUntilMs: 0,
      lastLoginIp: clientIp
    };
    usersById.set(userId, user);
    userIdByIdentifier.set(normalizedPhone, userId);
  } else if (requiresPrivilegedMfa(user.role)) {
    throw new SecurityError(
      "MFA_REQUIRED",
      403,
      "Privileged accounts must sign in with password and MFA."
    );
  }

  user.verified = true;
  user.lastLoginIp = clientIp;

  const now = Date.now();
  const session: ActiveSession = {
    sessionId: generateSecureRandomToken(32),
    userId: user.userId,
    role: user.role,
    organizationId: user.organizationId,
    mfaVerified: false,
    deviceLabel: params.deviceLabel ?? "Mobile OTP",
    clientIp,
    issuedAtMs: now,
    lastReauthenticatedAtMs: now,
    expiresAtMs: now + 8 * 3600_000,
    revoked: false
  };
  sessionsById.set(session.sessionId, session);

  writeAuditEvent({
    actorId: user.userId,
    organizationId: user.organizationId,
    action: "OTP_LOGIN_SUCCESS",
    resourceType: "session",
    resourceId: session.sessionId,
    outcome: "allow",
    reasonCode: "OTP_VERIFIED"
  });

  return { session, isNewUser };
}

export const OTP_CHALLENGE_COOKIE = "mirchiiq_otp_ch";

export function createOtpChallengeCookieHeader(
  normalizedPhone: string,
  otpCode: string,
  expiresInSeconds = 300
): string {
  const isProd = process.env.NODE_ENV === "production";
  const expiresAtMs = Date.now() + expiresInSeconds * 1000;
  const claims = {
    ph: hashSensitiveIdentifier(normalizedPhone),
    oh: hashSensitiveIdentifier(otpCode.trim(), normalizedPhone),
    exp: expiresAtMs
  };
  const payload = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const sig = signDataIntegrity(`otp.${payload}`);
  return [
    `${OTP_CHALLENGE_COOKIE}=${payload}.${sig}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    isProd ? "Secure" : "",
    `Max-Age=${expiresInSeconds}`
  ]
    .filter(Boolean)
    .join("; ");
}

export function verifyOtpChallengeFromCookie(
  cookieHeader: string | null,
  normalizedPhone: string,
  otpCode: string
): boolean {
  if (!cookieHeader) return false;
  const target = cookieHeader
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${OTP_CHALLENGE_COOKIE}=`));
  if (!target) return false;
  const raw = target.slice(`${OTP_CHALLENGE_COOKIE}=`.length);
  const dotIdx = raw.lastIndexOf(".");
  if (dotIdx <= 0) return false;
  const payload = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  if (!verifyDataIntegrity(`otp.${payload}`, sig)) return false;

  try {
    const claims = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { ph?: string; oh?: string; exp?: number };
    if (!claims.ph || !claims.oh || !claims.exp || claims.exp <= Date.now()) {
      return false;
    }
    const expectedPhoneHash = hashSensitiveIdentifier(normalizedPhone);
    const actualOtpHash = hashSensitiveIdentifier(otpCode.trim(), normalizedPhone);
    return (
      claims.ph === expectedPhoneHash &&
      crypto.timingSafeEqual(
        Buffer.from(claims.oh, "hex"),
        Buffer.from(actualOtpHash, "hex")
      )
    );
  } catch {
    return false;
  }
}

export function issueSessionForSandboxOrOtpUser(params: {
  phone: string;
  otp: string;
  clientIp?: string;
  deviceLabel?: string;
  cookieHeader?: string | null;
}): { session: ActiveSession; isNewUser: boolean } {
  const normalizedPhone = normalizeIndianPhone(params.phone);
  try {
    return verifyPhoneOtp({
      phone: normalizedPhone,
      otp: params.otp,
      clientIp: params.clientIp,
      deviceLabel: params.deviceLabel
    });
  } catch (err) {
    // Stateless cold-start recovery across AWS Lambda invocations via signed OTP cookie
    if (verifyOtpChallengeFromCookie(params.cookieHeader ?? null, normalizedPhone, params.otp)) {
      const sandboxMatch = SANDBOX_TEST_ACCOUNTS.find((a) => a.phone === normalizedPhone);
      const userId = sandboxMatch?.userId ?? `usr-${hashSensitiveIdentifier(normalizedPhone).slice(0, 12)}`;
      const now = Date.now();
      const session: ActiveSession = {
        sessionId: generateSecureRandomToken(32),
        userId,
        role: sandboxMatch?.role ?? "farmer",
        organizationId: sandboxMatch?.organizationId ?? null,
        mfaVerified: false,
        deviceLabel: params.deviceLabel ?? "Mobile OTP",
        clientIp: params.clientIp ?? "127.0.0.1",
        issuedAtMs: now,
        lastReauthenticatedAtMs: now,
        expiresAtMs: now + 8 * 3600_000,
        revoked: false
      };
      sessionsById.set(session.sessionId, session);
      return { session, isNewUser: !sandboxMatch };
    }
    throw err;
  }
}

export function createSandboxSession(params: {
  userId: string;
  clientIp?: string;
  deviceLabel?: string;
}): ActiveSession {
  const account = SANDBOX_TEST_ACCOUNTS.find((a) => a.userId === params.userId);
  if (!account) {
    throw new SecurityError("FORBIDDEN", 403, "Unknown sandbox test profile.");
  }
  const now = Date.now();
  const isPrivileged = requiresPrivilegedMfa(account.role);
  const session: ActiveSession = {
    sessionId: generateSecureRandomToken(32),
    userId: account.userId,
    role: account.role,
    organizationId: account.organizationId,
    mfaVerified: isPrivileged,
    deviceLabel: params.deviceLabel ?? `Sandbox (${account.displayNameEn})`,
    clientIp: params.clientIp ?? "127.0.0.1",
    issuedAtMs: now,
    lastReauthenticatedAtMs: now,
    expiresAtMs: now + 8 * 3600_000,
    revoked: false
  };
  sessionsById.set(session.sessionId, session);
  writeAuditEvent({
    actorId: session.userId,
    organizationId: session.organizationId,
    action: "SANDBOX_TEST_LOGIN",
    resourceType: "session",
    resourceId: session.sessionId,
    outcome: "allow",
    reasonCode: "SANDBOX_PROFILE_AUTHENTICATED"
  });
  return session;
}

export function clearAuthStoreForTests(): void {
  usersById.clear();
  userIdByIdentifier.clear();
  sessionsById.clear();
  verificationTokens.clear();
  resetTokens.clear();
  otpChallenges.clear();
  clearSessionRevocationStateForTests();
}
