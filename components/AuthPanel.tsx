"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Phone, ShieldCheck } from "lucide-react";
import { useApp } from "./AppContext";
import {
  AlertBanner,
  Button,
  Card,
  FieldInput,
  PageHeader
} from "./ui";

type AuthMode = "phone_otp" | "email_login" | "email_register";

export function AuthPanel() {
  const router = useRouter();
  const { lang, refreshSession } = useApp();
  const [mode, setMode] = useState<AuthMode>("phone_otp");

  // Phone + OTP state
  const [phone, setPhone] = useState("");
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [devPreviewOtp, setDevPreviewOtp] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");

  // Email + Password state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone })
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Unable to send OTP.");
        return;
      }
      setOtpSentTo(json.maskedPhone);
      if (json.devPreviewOtp) {
        setDevPreviewOtp(json.devPreviewOtp);
      }
      setSuccess(
        lang === "te"
          ? `${json.maskedPhone} నంబర్‌కు 6 అంకెల OTP పంపబడింది.`
          : `6-digit OTP sent to ${json.maskedPhone} (expires in 5 minutes).`
      );
    } catch {
      setError("Network error while requesting OTP.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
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

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      if (mode === "email_register") {
        const regRes = await fetch("/api/auth/register", {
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

      const loginRes = await fetch("/api/auth/login", {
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
    <div className="mx-auto max-w-lg space-y-6">
      <PageHeader
        title={lang === "te" ? "MirchiIQ ఖాతా సైన్ ఇన్" : "Sign in to MirchiIQ"}
        subtitle={
          lang === "te"
            ? "రైతు ఫోన్ OTP లేదా 15-అక్షరాల పాస్‌వర్డ్ ద్వారా సురక్షిత ప్రవేశం"
            : "OWASP ASVS Level 2 session security · Phone OTP or 15+ character password."
        }
      />

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => {
            setMode("phone_otp");
            setError(null);
          }}
          className={`focus-ring min-h-[44px] rounded-lg border px-2 text-xs font-medium ${
            mode === "phone_otp"
              ? "border-[var(--forest)] bg-[var(--forest)] text-white"
              : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink)]"
          }`}
        >
          {lang === "te" ? "ఫోన్ OTP" : "Phone OTP"}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("email_login");
            setError(null);
          }}
          className={`focus-ring min-h-[44px] rounded-lg border px-2 text-xs font-medium ${
            mode === "email_login"
              ? "border-[var(--forest)] bg-[var(--forest)] text-white"
              : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink)]"
          }`}
        >
          {lang === "te" ? "ఇమెయిల్ లాగిన్" : "Email Sign In"}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("email_register");
            setError(null);
          }}
          className={`focus-ring min-h-[44px] rounded-lg border px-2 text-xs font-medium ${
            mode === "email_register"
              ? "border-[var(--forest)] bg-[var(--forest)] text-white"
              : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink)]"
          }`}
        >
          {lang === "te" ? "కొత్త ఖాతా" : "Register"}
        </button>
      </div>

      {error && <AlertBanner tone="error">{error}</AlertBanner>}
      {success && <AlertBanner tone="info">{success}</AlertBanner>}

      {mode === "phone_otp" && (
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
            <Phone className="h-4 w-4 text-[var(--forest)]" />
            <span>
              {lang === "te"
                ? "మొబైల్ నంబర్ & OTP ధృవీకరణ"
                : "Mobile Number & 6-Digit OTP"}
            </span>
          </div>

          {!otpSentTo ? (
            <form onSubmit={handleRequestOtp} className="mt-4 space-y-4">
              <FieldInput
                label={lang === "te" ? "10 అంకెల మొబైల్ నంబర్" : "10-digit Indian mobile number"}
                type="tel"
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                hint="Rate-limited to 3 OTP requests per 15 minutes."
              />
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? "Sending..." : lang === "te" ? "OTP పంపు" : "Send 6-Digit OTP"}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="mt-4 space-y-4">
              {devPreviewOtp && (
                <AlertBanner tone="warning" title="Local Development OTP">
                  Dev/test preview code: <strong>{devPreviewOtp}</strong> (never returned in production).
                </AlertBanner>
              )}
              <FieldInput
                label={lang === "te" ? "6 అంకెల OTP నమోదు చేయండి" : "Enter 6-digit OTP"}
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                required
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setOtpSentTo(null);
                    setDevPreviewOtp(null);
                    setOtpCode("");
                  }}
                >
                  Change Number
                </Button>
                <Button type="submit" disabled={busy} className="flex-1">
                  {busy ? "Verifying..." : lang === "te" ? "OTP నిర్ధారించు" : "Verify & Sign In"}
                </Button>
              </div>
            </form>
          )}
        </Card>
      )}

      {(mode === "email_login" || mode === "email_register") && (
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
            <KeyRound className="h-4 w-4 text-[var(--forest)]" />
            <span>
              {mode === "email_register"
                ? lang === "te"
                  ? "కొత్త రైతు ఖాతా నమోదు"
                  : "Register Account (15+ char password)"
                : lang === "te"
                ? "ఇమెయిల్ మరియు పాస్‌వర్డ్"
                : "Email & Password Sign In"}
            </span>
          </div>

          <form onSubmit={handleEmailSubmit} className="mt-4 space-y-4">
            <FieldInput
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <FieldInput
              label="Password (minimum 15 characters)"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              hint="Password managers and pasted passphrases are supported."
            />
            {mode === "email_login" && (
              <FieldInput
                label="MFA Code (Required for operators & admins)"
                type="text"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
              />
            )}
            <Button type="submit" disabled={busy} className="w-full">
              {busy
                ? "Please wait..."
                : mode === "email_register"
                ? "Create Account"
                : "Sign In"}
            </Button>
          </form>
        </Card>
      )}

      <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--leaf)]" />
        <span>
          Sessions use signed HttpOnly cookies; tokens are never stored in localStorage.
        </span>
      </div>
    </div>
  );
}
