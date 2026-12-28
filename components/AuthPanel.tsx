"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  KeyRound,
  Lock,
  Phone,
  QrCode,
  ShieldCheck,
  UserCheck
} from "lucide-react";
import { csrfFetch } from "@/lib/csrfFetch";
import { SANDBOX_TEST_ACCOUNTS, SandboxTestAccount } from "@/lib/farmerDossiers";
import { useApp } from "./AppContext";
import { BrandLogo, DryingYardPattern } from "./BrandLogo";
import {
  AlertBanner,
  Button,
  Card,
  FieldInput,
  StatusBadge
} from "./ui";

type AuthMode = "phone_otp" | "email_login" | "email_register";

export function AuthPanel() {
  const { lang, refreshSession } = useApp();
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("phone_otp");

  const [phone, setPhone] = useState("+919848011101");
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [devPreviewOtp, setDevPreviewOtp] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function requestOtpForPhone(targetPhone: string) {
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const res = await csrfFetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: targetPhone })
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Unable to send OTP.");
        return;
      }
      setOtpSentTo(json.maskedPhone);
      if (json.devPreviewOtp) {
        setDevPreviewOtp(json.devPreviewOtp);
        setOtpCode(json.devPreviewOtp);
      }
      setSuccess(
        lang === "te"
          ? `${json.maskedPhone} నంబర్‌కు 6 అంకెల OTP పంపబడింది.`
          : `6-digit OTP issued for ${json.maskedPhone} (expires in 5 minutes).`
      );
    } catch {
      setError("Network error while requesting OTP.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    await requestOtpForPhone(phone);
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await csrfFetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          otp: otpCode,
          deviceLabel: "MirchiIQ Web"
        })
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Invalid OTP code.");
        return;
      }
      await refreshSession();
      router.push("/dashboard");
    } catch {
      setError("Network error while verifying OTP.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSandboxSignIn(account: SandboxTestAccount) {
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const res = await csrfFetch("/api/auth/sandbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: account.userId,
          deviceLabel: `MirchiIQ Web (${account.role})`
        })
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Unable to sign into sandbox profile.");
        return;
      }
      await refreshSession();
      if (account.role === "cold_storage_operator" || account.role === "fpo_admin") {
        router.push("/operator");
      } else {
        router.push("/dashboard");
      }
    } catch {
      setError("Network error during sandbox sign-in.");
    } finally {
      setBusy(false);
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      if (mode === "email_register") {
        const regRes = await csrfFetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            identifier: email,
            password,
            autoVerifyForDemo: true
          })
        });
        const regJson = await regRes.json();
        if (!regRes.ok) {
          setError(regJson.error ?? "Registration failed.");
          return;
        }
        setSuccess(
          regJson.verified
            ? "Account created and verified in dev mode. You can sign in now."
            : regJson.message
        );
        setMode("email_login");
        return;
      }

      const loginRes = await csrfFetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: email,
          password,
          mfaCode: mfaCode || undefined,
          deviceLabel: "MirchiIQ Web"
        })
      });
      const loginJson = await loginRes.json();
      if (!loginRes.ok) {
        setError(loginJson.error ?? "Sign in failed.");
        return;
      }
      await refreshSession();
      router.push("/dashboard");
    } catch {
      setError("Network error during authentication.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8 py-4 lg:py-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
        {/* Asymmetrical Editorial Left Narrative */}
        <div className="relative hidden overflow-hidden rounded-[16px] border border-[var(--border)] bg-[#243D30] p-10 text-[#FAF8F3] lg:col-span-5 lg:flex lg:min-h-[540px] lg:flex-col lg:justify-between">
          <div className="pointer-events-none absolute inset-0 text-[#DCE5D9] opacity-25">
            <DryingYardPattern className="h-full w-full" />
          </div>
          <div className="relative z-10">
            <BrandLogo inverted />
            <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D8C6AC]">
              SECURITY ARCHITECTURE · OWASP ASVS LEVEL 2
            </p>
            <h1 className="mt-3 font-serif-display text-4xl font-normal leading-tight text-[#FAF8F3]">
              Every farmer account isolated by default.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#DCE5D9]">
              HMAC-signed HttpOnly cookies persist cleanly across serverless Lambda invocations, backed by PostgreSQL Row-Level Security and Telugu-first Phone OTP verification.
            </p>
          </div>

          <div className="relative z-10 space-y-2 border-t border-white/15 pt-5 text-xs text-[#DCE5D9]">
            <p>• Passwords require 15+ characters for operator/email access.</p>
            <p>• Session tokens are never stored in browser localStorage.</p>
            <p>• All mutations enforce Origin &amp; per-session CSRF tokens.</p>
          </div>
        </div>

        {/* Right Authentication Form */}
        <div className="mx-auto w-full max-w-md lg:col-span-7">
          <Card elevated className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--mirchi)]">
                  MIRCHIIQ ACCESS
                </p>
                <h2 className="mt-1 font-serif-display text-3xl text-[var(--ink)]">
                  {lang === "te" ? "ఖాతా సైన్ ఇన్" : "Sign in to MirchiIQ"}
                </h2>
              </div>
              <StatusBadge tone="success" label="HttpOnly Cookie" />
            </div>

            <div className="mt-5 grid grid-cols-3 gap-1 rounded-[10px] bg-[var(--bg-subtle)] p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode("phone_otp");
                  setError(null);
                }}
                className={`min-h-[38px] rounded-[8px] font-medium transition-colors ${
                  mode === "phone_otp"
                    ? "bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs"
                    : "text-[var(--muted)]"
                }`}
              >
                {lang === "te" ? "ఫోన్ + OTP" : "Phone OTP"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("email_login");
                  setError(null);
                }}
                className={`min-h-[38px] rounded-[8px] font-medium transition-colors ${
                  mode === "email_login"
                    ? "bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs"
                    : "text-[var(--muted)]"
                }`}
              >
                {lang === "te" ? "ఇమెయిల్" : "Password"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("email_register");
                  setError(null);
                }}
                className={`min-h-[38px] rounded-[8px] font-medium transition-colors ${
                  mode === "email_register"
                    ? "bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs"
                    : "text-[var(--muted)]"
                }`}
              >
                {lang === "te" ? "కొత్త ఖాతా" : "Register"}
              </button>
            </div>

            {error && (
              <div className="mt-4">
                <AlertBanner tone="danger">{error}</AlertBanner>
              </div>
            )}
            {success && (
              <div className="mt-4">
                <AlertBanner tone="success">{success}</AlertBanner>
              </div>
            )}

            {mode === "phone_otp" ? (
              <div className="mt-5 space-y-5">
                <form onSubmit={handleRequestOtp} className="space-y-4">
                  <FieldInput
                    label={
                      lang === "te"
                        ? "మొబైల్ నంబర్ (10 అంకెలు)"
                        : "Indian Mobile Number"
                    }
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+919848011101"
                    hint={
                      lang === "te"
                        ? "టెస్ట్ రైతుల నంబర్లు: 9848011101, 9848022202, 9848033303"
                        : "Sandbox test phones: 9848011101 (Raju), 9848022202 (Lakshmi), 9848033303 (Venkat)"
                    }
                    required
                  />
                  <Button type="submit" variant="primary" className="w-full" disabled={busy}>
                    <Phone className="h-4 w-4" />
                    <span>
                      {busy
                        ? "Sending..."
                        : otpSentTo
                          ? lang === "te"
                            ? "OTP మళ్ళీ పంపు"
                            : "Resend 6-digit OTP"
                          : lang === "te"
                            ? "OTP పొందండి"
                            : "Send Verification OTP"}
                    </span>
                  </Button>
                </form>

                {otpSentTo && (
                  <form
                    onSubmit={handleVerifyOtp}
                    className="space-y-4 border-t border-[var(--border)] pt-5"
                  >
                    {devPreviewOtp && (
                      <AlertBanner tone="info" title="Sandbox Test Verification OTP">
                        Issued 6-digit OTP{" "}
                        <strong className="tabular-nums">{devPreviewOtp}</strong> via signed HttpOnly challenge cookie. Click Verify below to complete login.
                      </AlertBanner>
                    )}
                    <FieldInput
                      label={lang === "te" ? "6 అంకెల OTP" : "Enter 6-Digit OTP"}
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="123456"
                      required
                    />
                    <Button type="submit" variant="accent" className="w-full" disabled={busy}>
                      <ShieldCheck className="h-4 w-4" />
                      <span>{lang === "te" ? "నిర్ధారించి ప్రవేశించు" : "Verify & Continue"}</span>
                    </Button>
                  </form>
                )}
              </div>
            ) : (
              <form onSubmit={handleEmailSubmit} className="mt-5 space-y-4">
                <FieldInput
                  label="Email or Operator Identifier"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="farmer@gunturfarm.in"
                  required
                />
                <FieldInput
                  label="Password (minimum 15 characters)"
                  type="password"
                  minLength={15}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Use passphrase or password manager"
                  hint="ASVS Level 2 requires 15+ characters and rejects breached passwords."
                  required
                />
                {mode === "email_login" && (
                  <FieldInput
                    label="MFA Code (Operators / FPO Admins)"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder="Optional for standard farmers"
                  />
                )}
                <Button type="submit" variant="primary" className="w-full" disabled={busy}>
                  {mode === "email_register" ? (
                    <KeyRound className="h-4 w-4" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                  <span>
                    {busy
                      ? "Processing..."
                      : mode === "email_register"
                        ? "Create Verified Account"
                        : "Sign In Securely"}
                  </span>
                </Button>
              </form>
            )}

            <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs text-[var(--muted)]">
              <Link href="/demo" className="inline-flex items-center gap-1 font-medium text-[var(--forest)] hover:underline">
                <span>Try Interactive Demo</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link href="/scan" className="inline-flex items-center gap-1 font-medium text-[var(--mirchi)] hover:underline">
                <QrCode className="h-3.5 w-3.5" />
                <span>Scan Farmer QR</span>
              </Link>
            </div>
          </Card>
        </div>
      </div>

      {/* Sandbox Test Accounts Switcher */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--mirchi)]">
              LIVE SANDBOX PROFILES · ZERO PASSWORDS IN SOURCE
            </p>
            <h2 className="mt-1 font-serif-display text-2xl text-[var(--ink)]">
              {lang === "te"
                ? "పరీక్షా రైతులు & ఆపరేటర్ ఖాతాలు"
                : "Test Farmer, Operator & FPO Accounts"}
            </h2>
          </div>
          <StatusBadge tone="info" label="5 Audited Test Roles" />
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[var(--muted)]">
          Each test profile issues a real HMAC-signed <code>mirchiiq_sid</code> HttpOnly session cookie with its own role, organization boundary, and passport token. Standard farmer profiles can also sign in using the Phone + OTP form above.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {SANDBOX_TEST_ACCOUNTS.map((acc) => (
            <div
              key={acc.userId}
              className="flex flex-col justify-between rounded-[10px] border border-[var(--border)] bg-[var(--bg-canvas)] p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--ink)]">
                      {lang === "te" ? acc.displayNameTe : acc.displayNameEn}
                    </h3>
                    <p className="text-[11px] text-[var(--muted)]">{acc.regionLabel}</p>
                  </div>
                  <StatusBadge
                    tone={acc.role === "farmer" ? "success" : "warning"}
                    label={acc.role.replace(/_/g, " ")}
                  />
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-[var(--muted)]">
                  {lang === "te" ? acc.summaryTe : acc.summaryEn}
                </p>
                <p className="mt-2 font-mono text-[11px] text-[var(--forest)]">
                  {acc.identifier}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border)] pt-3">
                <Button
                  variant="primary"
                  className="min-h-[38px] flex-1 px-3 text-xs"
                  disabled={busy}
                  onClick={() => void handleSandboxSignIn(acc)}
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>{lang === "te" ? "సైన్ ఇన్" : "Quick Sign In"}</span>
                </Button>
                {acc.phone && (
                  <Button
                    variant="secondary"
                    className="min-h-[38px] px-3 text-xs"
                    disabled={busy}
                    onClick={() => {
                      setMode("phone_otp");
                      setPhone(acc.phone!);
                      void requestOtpForPhone(acc.phone!);
                    }}
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>OTP</span>
                  </Button>
                )}
                {acc.defaultPassportToken && (
                  <Link
                    href={`/p/${acc.defaultPassportToken}`}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
                  >
                    <QrCode className="h-3.5 w-3.5 text-[var(--mirchi)]" />
                    <span>QR</span>
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
