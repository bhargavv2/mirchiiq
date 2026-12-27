"use client";

import { AppShell } from "@/components/AppShell";
import { MarketEvidencePanel } from "@/components/MarketEvidencePanel";

export default function EvidencePage() {
  return <AppShell>{(lang) => <MarketEvidencePanel lang={lang} />}</AppShell>;
}
