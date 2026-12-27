"use client";

import { AppShell } from "@/components/AppShell";
import { KallamGuardPanel } from "@/components/KallamGuardPanel";

export default function DryingPage() {
  return <AppShell>{(lang) => <KallamGuardPanel lang={lang} />}</AppShell>;
}
