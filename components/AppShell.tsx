"use client";

import { useState } from "react";
import { LanguageCode } from "@/domain";
import { HeaderNav } from "./HeaderNav";

interface AppShellProps {
  children: (lang: LanguageCode) => React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [lang, setLang] = useState<LanguageCode>("te");
  const [largeText, setLargeText] = useState(false);

  return (
    <div className="min-h-screen bg-[#FAF8F4]">
      <HeaderNav
        lang={lang}
        onChangeLang={setLang}
        largeText={largeText}
        onToggleLargeText={() => setLargeText((v) => !v)}
      />
      <main className="mx-auto max-w-5xl px-3 py-5 sm:px-6">
        {children(lang)}
      </main>
    </div>
  );
}
