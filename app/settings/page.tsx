"use client";

import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppContext";
import { Button, Card, PageHeader, StatusBadge } from "@/components/ui";

function SettingsContent() {
  const {
    lang,
    setLang,
    theme,
    setTheme,
    largeText,
    toggleLargeText,
    session,
    signOut
  } = useApp();

  return (
    <div className="space-y-6">
      <PageHeader
        title={lang === "te" ? "సెట్టింగ్‌లు" : "Settings"}
        subtitle="Language, theme, accessibility, privacy, and session controls."
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            {lang === "te" ? "భాష & ప్రదర్శన" : "Language & Appearance"}
          </h2>

          <div className="flex items-center justify-between">
            <span className="text-sm text-[var(--ink)]">Language</span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant={lang === "te" ? "primary" : "outline"}
                onClick={() => setLang("te")}
              >
                తెలుగు
              </Button>
              <Button
                size="sm"
                variant={lang === "en" ? "primary" : "outline"}
                onClick={() => setLang("en")}
              >
                English
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-[var(--ink)]">Theme</span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant={theme === "light" ? "primary" : "outline"}
                onClick={() => setTheme("light")}
              >
                Light
              </Button>
              <Button
                size="sm"
                variant={theme === "dark" ? "primary" : "outline"}
                onClick={() => setTheme("dark")}
              >
                Dark
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-[var(--ink)]">Large Text (Accessibility)</span>
            <Button
              size="sm"
              variant={largeText ? "primary" : "outline"}
              onClick={toggleLargeText}
            >
              {largeText ? "Enabled" : "Disabled"}
            </Button>
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            {lang === "te" ? "ఖాతా & గోప్యత" : "Account & Privacy"}
          </h2>

          <div className="flex items-center justify-between">
            <span className="text-sm text-[var(--ink)]">Session Status</span>
            <StatusBadge
              tone={session.authenticated ? "success" : "neutral"}
              label={session.authenticated ? `Signed in (${session.role})` : "Guest Mode"}
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            {session.authenticated ? (
              <>
                <Button size="sm" variant="outline" onClick={() => signOut(false)}>
                  Sign Out This Device
                </Button>
                <Button size="sm" variant="danger" onClick={() => signOut(true)}>
                  Log Out All Devices
                </Button>
              </>
            ) : (
              <Link
                href="/login"
                className="focus-ring inline-flex min-h-[40px] items-center rounded-lg bg-[var(--forest)] px-4 text-xs font-medium text-white"
              >
                Sign In with Phone OTP or Email
              </Link>
            )}
            <Link
              href="/privacy"
              className="focus-ring inline-flex min-h-[40px] items-center rounded-lg border border-[var(--border)] px-4 text-xs font-medium text-[var(--ink)]"
            >
              Privacy &amp; DPDP Rights
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <AppShell>
      <SettingsContent />
    </AppShell>
  );
}
