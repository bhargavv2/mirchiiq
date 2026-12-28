"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState
} from "react";
import { csrfFetch, fetchSessionShared, setCachedCsrfToken } from "@/lib/csrfFetch";
import type { LanguageCode } from "@/domain";
import type { UserRole } from "@/security/authentication";

export type ThemeMode = "light" | "dark";

export interface SessionInfo {
  authenticated: boolean;
  userId: string | null;
  displayNameEn: string | null;
  displayNameTe: string | null;
  regionLabel: string | null;
  defaultPassportToken: string | null;
  primaryLotId: string | null;
  role: UserRole;
  organizationId: string | null;
  csrfToken: string | null;
}

interface AppContextValue {
  lang: LanguageCode;
  setLang: (lang: LanguageCode) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  largeText: boolean;
  toggleLargeText: () => void;
  session: SessionInfo;
  refreshSession: () => Promise<void>;
  signOut: (allDevices?: boolean) => Promise<void>;
}

const DEFAULT_SESSION: SessionInfo = {
  authenticated: false,
  userId: null,
  displayNameEn: null,
  displayNameTe: null,
  regionLabel: null,
  defaultPassportToken: null,
  primaryLotId: null,
  role: "public_buyer",
  organizationId: null,
  csrfToken: null
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LanguageCode>("te");
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [largeText, setLargeText] = useState(false);
  const [session, setSession] = useState<SessionInfo>(DEFAULT_SESSION);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedTheme = window.localStorage.getItem("mirchiiq_theme");
    if (savedTheme === "dark" || savedTheme === "light") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setThemeState(savedTheme);
    } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      setThemeState("dark");
    }

    const savedLang = window.localStorage.getItem("mirchiiq_lang");
    if (savedLang === "en" || savedLang === "te") {
      setLangState(savedLang);
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", theme);
      document.documentElement.lang = lang;
      document.body.classList.toggle("large-text", largeText);
    }
  }, [theme, lang, largeText]);

  const setLang = useCallback((next: LanguageCode) => {
    setLangState(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("mirchiiq_lang", next);
    }
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("mirchiiq_theme", next);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "light" ? "dark" : "light");
  }, [theme, setTheme]);

  const toggleLargeText = useCallback(() => {
    setLargeText((v) => !v);
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const data = await fetchSessionShared(true);
      if (data.authenticated) {
        setCachedCsrfToken(data.csrfToken ?? null);
        setSession({
          authenticated: true,
          userId: data.userId ?? null,
          displayNameEn: data.displayNameEn ?? data.userId ?? null,
          displayNameTe: data.displayNameTe ?? data.userId ?? null,
          regionLabel: data.regionLabel ?? null,
          defaultPassportToken: data.defaultPassportToken ?? null,
          primaryLotId: data.primaryLotId ?? null,
          role: (data.role as UserRole) ?? "farmer",
          organizationId: data.organizationId ?? null,
          csrfToken: data.csrfToken ?? null
        });
      } else {
        setCachedCsrfToken(null);
        setSession(DEFAULT_SESSION);
      }
    } catch {
      setCachedCsrfToken(null);
      setSession(DEFAULT_SESSION);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchSessionShared(false).then((data) => {
      if (!active) return;
      if (data.authenticated) {
        setSession({
          authenticated: true,
          userId: data.userId ?? null,
          displayNameEn: data.displayNameEn ?? data.userId ?? null,
          displayNameTe: data.displayNameTe ?? data.userId ?? null,
          regionLabel: data.regionLabel ?? null,
          defaultPassportToken: data.defaultPassportToken ?? null,
          primaryLotId: data.primaryLotId ?? null,
          role: (data.role as UserRole) ?? "farmer",
          organizationId: data.organizationId ?? null,
          csrfToken: data.csrfToken ?? null
        });
      } else {
        setSession(DEFAULT_SESSION);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const signOut = useCallback(async (allDevices = false) => {
    await csrfFetch(`/api/auth/logout${allDevices ? "?all=true" : ""}`, {
      method: "POST"
    }).catch(() => undefined);
    setCachedCsrfToken(null);
    setSession(DEFAULT_SESSION);
  }, []);

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        theme,
        toggleTheme,
        setTheme,
        largeText,
        toggleLargeText,
        session,
        refreshSession,
        signOut
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used within AppProvider");
  }
  return ctx;
}
