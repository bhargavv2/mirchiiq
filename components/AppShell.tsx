"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  CloudSun,
  HelpCircle,
  Home,
  Languages,
  LogOut,
  Menu,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  Scale,
  ScanLine,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
  UserCheck,
  Warehouse,
  X
} from "lucide-react";
import { useApp } from "./AppContext";
import { BrandLogo } from "./BrandLogo";

interface NavItem {
  href: string;
  labelEn: string;
  labelTe: string;
  mobileEn: string;
  mobileTe: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const PRIMARY_NAV: NavItem[] = [
  {
    href: "/dashboard",
    labelEn: "Overview",
    labelTe: "అవలోకనం",
    mobileEn: "Home",
    mobileTe: "హోమ్",
    icon: Home
  },
  {
    href: "/harvest",
    labelEn: "My Harvest",
    labelTe: "నా పంట",
    mobileEn: "Harvest",
    mobileTe: "పంట",
    icon: Package
  },
  {
    href: "/market",
    labelEn: "Market Prices",
    labelTe: "మార్కెట్ ధరలు",
    mobileEn: "Market",
    mobileTe: "మార్కెట్",
    icon: BarChart3
  },
  {
    href: "/drying",
    labelEn: "Drying Monitor",
    labelTe: "ఆరబెట్టుట",
    mobileEn: "Drying",
    mobileTe: "తేమ",
    icon: CloudSun
  },
  {
    href: "/sell-or-store",
    labelEn: "Sell or Store",
    labelTe: "అమ్ము లేదా నిల్వ",
    mobileEn: "Plan",
    mobileTe: "ప్రణాళిక",
    icon: Scale
  }
];

const SECONDARY_NAV: Omit<NavItem, "mobileEn" | "mobileTe">[] = [
  {
    href: "/scan",
    labelEn: "Scan Farmer QR",
    labelTe: "రైతు QR స్కాన్",
    icon: ScanLine
  },
  {
    href: "/passports",
    labelEn: "Lot Passports",
    labelTe: "లాట్ పాస్‌పోర్ట్‌లు",
    icon: QrCode
  },
  {
    href: "/facilities",
    labelEn: "Storage Facilities",
    labelTe: "కోల్డ్ స్టోరేజ్‌లు",
    icon: Warehouse
  },
  {
    href: "/notifications",
    labelEn: "Notifications",
    labelTe: "సూచనలు",
    icon: Bell
  },
  {
    href: "/settings",
    labelEn: "Settings",
    labelTe: "సెట్టింగ్స్",
    icon: Settings
  },
  {
    href: "/help",
    labelEn: "Help & Support",
    labelTe: "సహాయం",
    icon: HelpCircle
  }
];

const OPERATOR_NAV: Omit<NavItem, "mobileEn" | "mobileTe">[] = [
  {
    href: "/operator",
    labelEn: "Operator Console",
    labelTe: "ఆపరేటర్ కన్సోల్",
    icon: Shield
  },
  {
    href: "/security",
    labelEn: "Security Center",
    labelTe: "భద్రత కేంద్రం",
    icon: ShieldCheck
  }
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { lang, setLang, theme, toggleTheme, session, signOut } = useApp();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isPrivileged =
    session.role === "cold_storage_operator" ||
    session.role === "fpo_admin" ||
    session.role === "platform_admin";

  const isActive = (href: string) =>
    pathname === href ||
    (href === "/sell-or-store" && pathname === "/demo") ||
    (href === "/market" && pathname === "/evidence");

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--ink)]">
      {/* Desktop collapsible sidebar (240px / 68px) */}
      <aside
        className={`no-print hidden shrink-0 flex-col border-r border-[var(--border)] bg-[var(--bg-surface)] transition-[width] duration-200 lg:flex ${
          collapsed ? "w-[72px]" : "w-[244px]"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--border)] px-4">
          <Link href="/" className="focus-ring rounded-[8px]">
            <BrandLogo compact={collapsed} />
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex h-8 w-8 items-center justify-center rounded-[8px] text-[var(--muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)] focus-ring"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          <div>
            {!collapsed && (
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                {lang === "te" ? "ప్రధానం" : "Workspace"}
              </p>
            )}
            <ul className="space-y-1">
              {PRIMARY_NAV.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      title={lang === "te" ? item.labelTe : item.labelEn}
                      className={`flex min-h-[40px] items-center gap-3 rounded-[8px] px-3 text-sm transition-colors focus-ring ${
                        active
                          ? "border-l-2 border-[var(--mirchi)] bg-[var(--bg-subtle)] font-semibold text-[var(--ink)]"
                          : "font-medium text-[var(--muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)]"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? "text-[var(--mirchi)]" : "text-[var(--muted)]"
                        }`}
                        strokeWidth={1.75}
                      />
                      {!collapsed && (
                        <span className="truncate">
                          {lang === "te" ? item.labelTe : item.labelEn}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            {!collapsed && (
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                {lang === "te" ? "మరిన్ని" : "Records & Account"}
              </p>
            )}
            <ul className="space-y-1">
              {SECONDARY_NAV.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      title={lang === "te" ? item.labelTe : item.labelEn}
                      className={`flex min-h-[40px] items-center gap-3 rounded-[8px] px-3 text-sm transition-colors focus-ring ${
                        active
                          ? "border-l-2 border-[var(--mirchi)] bg-[var(--bg-subtle)] font-semibold text-[var(--ink)]"
                          : "font-medium text-[var(--muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)]"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      {!collapsed && (
                        <span className="truncate">
                          {lang === "te" ? item.labelTe : item.labelEn}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          {isPrivileged && (
            <div>
              {!collapsed && (
                <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
                  {lang === "te" ? "నిర్వాహక" : "Operations"}
                </p>
              )}
              <ul className="space-y-1">
                {OPERATOR_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={`flex min-h-[40px] items-center gap-3 rounded-[8px] px-3 text-sm transition-colors focus-ring ${
                          active
                            ? "border-l-2 border-[var(--mirchi)] bg-[var(--bg-subtle)] font-semibold text-[var(--ink)]"
                            : "font-medium text-[var(--muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)]"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                        {!collapsed && (
                          <span className="truncate">
                            {lang === "te" ? item.labelTe : item.labelEn}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </nav>

        {/* Compact profile footer */}
        <div className="border-t border-[var(--border)] p-3">
          {session.authenticated ? (
            <div className="flex items-center justify-between gap-2 rounded-[8px] bg-[var(--bg-subtle)] px-3 py-2">
              {!collapsed && (
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[var(--ink)]">
                    {lang === "te"
                      ? (session.displayNameTe ?? session.userId)
                      : (session.displayNameEn ?? session.userId)}
                  </p>
                  <p className="truncate text-[11px] capitalize text-[var(--muted)]">
                    {session.role.replace(/_/g, " ")}
                  </p>
                </div>
              )}
              <button
                type="button"
                onClick={() => void signOut(false)}
                aria-label="Sign out"
                title="Sign out"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[var(--muted)] hover:bg-[var(--bg-surface)] hover:text-[var(--error)] focus-ring"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="flex min-h-[40px] items-center justify-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--border)]/40 focus-ring"
            >
              <UserCheck className="h-4 w-4 text-[var(--forest)]" />
              {!collapsed && (
                <span>{lang === "te" ? "సైన్ ఇన్" : "Sign In"}</span>
              )}
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Top Bar */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--bg-canvas)]/92 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-11 w-11 items-center justify-center rounded-[8px] text-[var(--ink)] hover:bg-[var(--bg-subtle)] focus-ring"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/" className="focus-ring rounded-[6px]">
              <BrandLogo />
            </Link>
          </div>

          <div className="hidden items-center gap-2 text-xs text-[var(--muted)] lg:flex">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--leaf)]" />
            <span>Guntur Chilli Yard · Post-Harvest Decision Intelligence</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === "te" ? "en" : "te")}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)] focus-ring"
            >
              <Languages className="h-3.5 w-3.5 text-[var(--mirchi)]" />
              <span>{lang === "te" ? "English" : "తెలుగు"}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink)] hover:bg-[var(--bg-subtle)] focus-ring"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Page Container */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile Drawer for Secondary & Operator Pages */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[var(--border)] bg-[var(--bg-surface)] p-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <BrandLogo />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-11 w-11 items-center justify-center rounded-[8px] text-[var(--muted)] hover:bg-[var(--bg-subtle)] focus-ring"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 flex-1 space-y-5 overflow-y-auto">
              <ul className="space-y-1">
                {SECONDARY_NAV.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setDrawerOpen(false)}
                        className="flex min-h-[44px] items-center gap-3 rounded-[8px] px-3 text-sm font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
                      >
                        <Icon className="h-4 w-4 text-[var(--muted)]" />
                        <span>{lang === "te" ? item.labelTe : item.labelEn}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {isPrivileged && (
                <ul className="space-y-1 border-t border-[var(--border)] pt-4">
                  {OPERATOR_NAV.map((item) => {
                    const Icon = item.icon;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => setDrawerOpen(false)}
                          className="flex min-h-[44px] items-center gap-3 rounded-[8px] px-3 text-sm font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
                        >
                          <Icon className="h-4 w-4 text-[var(--muted)]" />
                          <span>{lang === "te" ? item.labelTe : item.labelEn}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <div className="border-t border-[var(--border)] pt-3">
              {session.authenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    void signOut(false);
                    setDrawerOpen(false);
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2 rounded-[8px] px-3 text-sm font-medium text-[var(--error)] hover:bg-[var(--error-soft)]"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{lang === "te" ? "సైన్ అవుట్" : "Sign Out"}</span>
                </button>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setDrawerOpen(false)}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-[8px] bg-[var(--forest)] text-sm font-semibold text-[#FAF8F3]"
                >
                  {lang === "te" ? "సైన్ ఇన్" : "Sign In"}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fixed 5-item Mobile Bottom Navigation (44px+ touch targets, safe area) */}
      <nav
        aria-label="Mobile primary navigation"
        className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border)] bg-[var(--bg-surface)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="grid grid-cols-5">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition-colors ${
                  active ? "text-[var(--mirchi)]" : "text-[var(--muted)]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" strokeWidth={active ? 2.1 : 1.75} />
                <span className="max-w-full truncate">
                  {lang === "te" ? item.mobileTe : item.mobileEn}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
