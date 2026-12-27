"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Calculator,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  LayoutDashboard,
  LineChart,
  Lock,
  Menu,
  Moon,
  Package,
  QrCode,
  Settings,
  ShieldCheck,
  Sun,
  ThermometerSun,
  UserCheck,
  Warehouse,
  X
} from "lucide-react";
import { useApp } from "./AppContext";
import { COPY } from "@/lib/i18n";

interface AppShellProps {
  children: React.ReactNode;
  hideSidebarOnLanding?: boolean;
}

export function AppShell({
  children,
  hideSidebarOnLanding = false
}: AppShellProps) {
  const pathname = usePathname();
  const { lang, setLang, theme, toggleTheme, session, signOut } = useApp();
  const c = COPY[lang];
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const isPrivileged =
    session.authenticated &&
    (session.role === "cold_storage_operator" ||
      session.role === "fpo_admin" ||
      session.role === "platform_admin");

  const primaryNav = [
    {
      href: "/dashboard",
      label: c.navOverview,
      mobileLabel: lang === "te" ? "హోమ్" : "Home",
      icon: LayoutDashboard
    },
    {
      href: "/harvest",
      label: c.navHarvest,
      mobileLabel: lang === "te" ? "పంట" : "Harvest",
      icon: Package
    },
    {
      href: "/evidence",
      label: c.navMarket,
      mobileLabel: lang === "te" ? "ధరలు" : "Market",
      icon: LineChart
    },
    {
      href: "/drying",
      label: c.navDrying,
      mobileLabel: lang === "te" ? "కళ్ళం" : "Drying",
      icon: ThermometerSun
    },
    {
      href: "/sell-or-store",
      label: c.navSellOrStore,
      mobileLabel: lang === "te" ? "ప్లాన్" : "Plan",
      icon: Calculator
    }
  ];

  const secondaryNav = [
    { href: "/passports", label: c.navPassports, icon: QrCode },
    { href: "/facilities", label: c.navFacilities, icon: Warehouse },
    { href: "/notifications", label: c.navNotifications, icon: Bell },
    { href: "/settings", label: c.navSettings, icon: Settings },
    { href: "/help", label: c.navHelp, icon: HelpCircle }
  ];

  if (hideSidebarOnLanding) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink)]">
        <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Link
              href="/"
              className="focus-ring flex items-center gap-2 text-lg font-semibold tracking-tight text-[var(--ink)]"
            >
              <span
                aria-hidden="true"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--forest)] text-xs font-bold text-white"
              >
                M
              </span>
              <span>
                {c.appName}
                <span className="text-[var(--mirchi)]">.</span>
              </span>
            </Link>

            <nav
              aria-label="Landing navigation"
              className="hidden items-center gap-5 text-sm font-medium text-[var(--muted)] md:flex"
            >
              <Link href="/dashboard" className="hover:text-[var(--ink)]">
                {c.navOverview}
              </Link>
              <Link href="/sell-or-store" className="hover:text-[var(--ink)]">
                {c.navSellOrStore}
              </Link>
              <Link href="/evidence" className="hover:text-[var(--ink)]">
                {c.navMarket}
              </Link>
              <Link href="/drying" className="hover:text-[var(--ink)]">
                {c.navDrying}
              </Link>
              <Link href="/demo" className="hover:text-[var(--ink)]">
                {c.navDemo}
              </Link>
            </nav>

            <div className="flex items-center gap-2">
              <div
                role="group"
                aria-label="Language"
                className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5 text-xs"
              >
                <button
                  type="button"
                  onClick={() => setLang("te")}
                  aria-pressed={lang === "te"}
                  className={`focus-ring min-h-[34px] rounded-md px-2.5 font-medium transition ${
                    lang === "te"
                      ? "bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs"
                      : "text-[var(--muted)]"
                  }`}
                >
                  తెలుగు
                </button>
                <button
                  type="button"
                  onClick={() => setLang("en")}
                  aria-pressed={lang === "en"}
                  className={`focus-ring min-h-[34px] rounded-md px-2.5 font-medium transition ${
                    lang === "en"
                      ? "bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs"
                      : "text-[var(--muted)]"
                  }`}
                >
                  EN
                </button>
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
                className="focus-ring flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
              >
                {theme === "light" ? (
                  <Moon className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <Sun className="h-4 w-4" strokeWidth={1.75} />
                )}
              </button>

              <Link
                href={session.authenticated ? "/dashboard" : "/login"}
                className="focus-ring inline-flex min-h-[36px] items-center rounded-lg bg-[var(--forest)] px-3.5 text-xs font-medium text-white hover:bg-[var(--forest-hover)] sm:text-sm"
              >
                {session.authenticated ? c.navOverview : c.navLogin}
              </Link>
            </div>
          </div>
        </header>
        <main>{children}</main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--ink)]">
      {/* Desktop Sidebar (240px collapsible) */}
      <aside
        aria-label="Primary sidebar"
        className={`hidden shrink-0 border-r border-[var(--border)] bg-[var(--bg-surface)] transition-all md:flex md:flex-col ${
          collapsed ? "w-[72px]" : "w-60"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-4">
          {!collapsed && (
            <Link
              href="/"
              className="focus-ring flex items-center gap-2 text-base font-semibold tracking-tight text-[var(--ink)]"
            >
              <span
                aria-hidden="true"
                className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[var(--forest)] text-xs font-bold text-white"
              >
                M
              </span>
              <span>
                {c.appName}
                <span className="text-[var(--mirchi)]">.</span>
              </span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="focus-ring flex h-8 w-8 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)]"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-2.5 py-4">
          <div>
            {!collapsed && (
              <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                {lang === "te" ? "ప్రధానం" : "Workspace"}
              </div>
            )}
            <nav className="space-y-1">
              {primaryNav.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  (item.href === "/sell-or-store" && pathname === "/demo") ||
                  (item.href === "/evidence" && pathname === "/market");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={item.label}
                    className={`focus-ring flex min-h-[40px] items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition ${
                      active
                        ? "bg-[var(--forest)] text-white"
                        : "text-[var(--muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div>
            {!collapsed && (
              <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                {lang === "te" ? "సహాయం & వివరాలు" : "Operations"}
              </div>
            )}
            <nav className="space-y-1">
              {secondaryNav.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={item.label}
                    className={`focus-ring flex min-h-[40px] items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition ${
                      active
                        ? "bg-[var(--forest)] text-white"
                        : "text-[var(--muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}

              {isPrivileged && (
                <Link
                  href="/operator"
                  title={c.navOperator}
                  className={`focus-ring flex min-h-[40px] items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition ${
                    pathname === "/operator"
                      ? "bg-[var(--forest)] text-white"
                      : "text-[var(--muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)]"
                  }`}
                >
                  <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  {!collapsed && <span className="truncate">{c.navOperator}</span>}
                </Link>
              )}

              {session.authenticated && session.role === "platform_admin" && (
                <Link
                  href="/security"
                  title="Security Center"
                  className={`focus-ring flex min-h-[40px] items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition ${
                    pathname === "/security"
                      ? "bg-[var(--forest)] text-white"
                      : "text-[var(--muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)]"
                  }`}
                >
                  <Lock className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  {!collapsed && <span className="truncate">Security Center</span>}
                </Link>
              )}
            </nav>
          </div>
        </div>

        <div className="border-t border-[var(--border)] p-3">
          {session.authenticated ? (
            <div className="space-y-2">
              {!collapsed && (
                <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <UserCheck className="h-3.5 w-3.5 text-[var(--leaf)]" />
                  <span className="truncate">{session.role}</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => signOut(false)}
                className="focus-ring w-full rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
              >
                {collapsed ? "Out" : lang === "te" ? "సైన్ అవుట్" : "Sign Out"}
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="focus-ring flex min-h-[38px] w-full items-center justify-center rounded-lg bg-[var(--forest)] px-3 text-xs font-medium text-white hover:bg-[var(--forest-hover)]"
            >
              {collapsed ? "In" : c.navLogin}
            </Link>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg-surface)]/95 px-3 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open menu"
              className="focus-ring flex h-11 w-11 items-center justify-center rounded-lg text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
            >
              <Menu className="h-5 w-5" strokeWidth={1.75} />
            </button>
            <Link
              href="/"
              className="text-base font-semibold tracking-tight text-[var(--ink)]"
            >
              {c.appName}
              <span className="text-[var(--mirchi)]">.</span>
            </Link>
          </div>

          <div className="hidden text-xs font-medium text-[var(--muted)] md:block">
            {c.tagline} · Guntur AMC
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Language selection"
              className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => setLang("te")}
                aria-pressed={lang === "te"}
                className={`focus-ring min-h-[34px] rounded-md px-2.5 font-medium transition ${
                  lang === "te"
                    ? "bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs"
                    : "text-[var(--muted)]"
                }`}
              >
                తెలుగు
              </button>
              <button
                type="button"
                onClick={() => setLang("en")}
                aria-pressed={lang === "en"}
                className={`focus-ring min-h-[34px] rounded-md px-2.5 font-medium transition ${
                  lang === "en"
                    ? "bg-[var(--bg-surface)] text-[var(--ink)] shadow-xs"
                    : "text-[var(--muted)]"
                }`}
              >
                English
              </button>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "light" ? "Dark mode" : "Light mode"}
              className="focus-ring flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <Sun className="h-4 w-4" strokeWidth={1.75} />
              )}
            </button>

            <Link
              href={session.authenticated ? "/settings" : "/login"}
              className="focus-ring hidden min-h-[36px] items-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)] sm:inline-flex"
            >
              {session.authenticated
                ? lang === "te"
                  ? "ఖాతా"
                  : "Account"
                : c.navLogin}
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-5 sm:px-6">
          {children}
        </main>
      </div>

      {/* Mobile Secondary Drawer */}
      {mobileDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile menu"
          className="fixed inset-0 z-50 flex bg-black/50 md:hidden"
        >
          <div className="flex w-72 flex-col bg-[var(--bg-surface)] p-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <span className="text-base font-semibold text-[var(--ink)]">
                {c.appName}
              </span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileDrawerOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[var(--ink)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-4 flex-1 space-y-1">
              {[...primaryNav, ...secondaryNav].map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileDrawerOpen(false)}
                    className={`flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm font-medium ${
                      active
                        ? "bg-[var(--forest)] text-white"
                        : "text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              {isPrivileged && (
                <Link
                  href="/operator"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
                >
                  <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
                  <span>{c.navOperator}</span>
                </Link>
              )}
            </nav>
            <div className="border-t border-[var(--border)] pt-3">
              {session.authenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    signOut(false);
                    setMobileDrawerOpen(false);
                  }}
                  className="min-h-[44px] w-full rounded-lg border border-[var(--border)] text-sm font-medium text-[var(--ink)]"
                >
                  {lang === "te" ? "సైన్ అవుట్" : "Sign Out"}
                </button>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[var(--forest)] text-sm font-medium text-white"
                >
                  {c.navLogin}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom 5-Tab Navigation (44px+ touch targets) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[var(--border)] bg-[var(--bg-surface)] md:hidden"
      >
        {primaryNav.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href ||
            (item.href === "/sell-or-store" && pathname === "/demo") ||
            (item.href === "/evidence" && pathname === "/market");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`focus-ring flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1 text-[10px] font-medium ${
                active ? "text-[var(--forest)]" : "text-[var(--muted)]"
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.75} />
              <span className="max-w-full truncate">{item.mobileLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
