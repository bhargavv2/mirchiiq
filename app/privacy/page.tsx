"use client";

import { AppShell } from "@/components/AppShell";
import { PrivacyConsentPanel } from "@/components/PrivacyConsentPanel";

export default function PrivacyPage() {
  return <AppShell>{(lang) => <PrivacyConsentPanel lang={lang} />}</AppShell>;
}
