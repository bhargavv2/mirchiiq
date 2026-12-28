"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  X,
  XCircle
} from "lucide-react";

type ButtonVariant = "primary" | "accent" | "secondary" | "outline" | "ghost" | "danger";

export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
}) {
  const base =
    "inline-flex items-center justify-center gap-2 font-medium transition-colors duration-150 focus-ring disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer select-none whitespace-nowrap";

  const sizes = {
    sm: "min-h-[38px] rounded-[8px] px-3.5 text-xs",
    md: "min-h-[44px] rounded-[10px] px-4.5 py-2 text-sm",
    lg: "min-h-[48px] rounded-[10px] px-6 py-2.5 text-base"
  };

  const variants: Record<ButtonVariant, string> = {
    primary:
      "bg-[var(--forest)] text-[#FAF8F3] hover:bg-[var(--forest-hover)] border border-transparent",
    accent:
      "bg-[var(--mirchi)] text-[#FAF8F3] hover:bg-[var(--mirchi-deep)] border border-transparent",
    secondary:
      "bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border)] hover:bg-[var(--bg-subtle)]",
    outline:
      "bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border)] hover:bg-[var(--bg-subtle)]",
    ghost:
      "bg-transparent text-[var(--muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)] border border-transparent",
    danger:
      "bg-[var(--error)] text-white hover:opacity-90 border border-transparent"
  };

  return (
    <button
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({
  children,
  className = "",
  elevated = false
}: {
  children: React.ReactNode;
  className?: string;
  elevated?: boolean;
}) {
  return (
    <div
      className={`rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] ${
        elevated ? "shadow-[0_8px_24px_-12px_rgba(28,33,29,0.12)]" : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function EditorialDivider({ className = "" }: { className?: string }) {
  return <hr className={`border-0 border-t border-[var(--border)] ${className}`} />;
}

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  action
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--mirchi)]">
            {eyebrow}
          </p>
        )}
        <h1 className="app-h1 font-normal text-[var(--ink)]">{title}</h1>
        {subtitle && (
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{action}</div>}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  hint,
  tone = "neutral"
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "neutral" | "forest" | "mirchi" | "warning";
}) {
  const accent =
    tone === "forest"
      ? "text-[var(--leaf)]"
      : tone === "mirchi"
        ? "text-[var(--mirchi)]"
        : tone === "warning"
          ? "text-[var(--warning)]"
          : "text-[var(--ink)]";

  return (
    <Card className="p-4 sm:p-5">
      <p className="text-xs font-medium text-[var(--muted)]">{label}</p>
      <p className={`mt-1.5 text-2xl font-semibold tabular-nums sm:text-[28px] ${accent}`}>
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-[var(--muted)]">{hint}</p>}
    </Card>
  );
}

export type BadgeTone = "success" | "warning" | "danger" | "info" | "neutral";

export function StatusBadge({
  tone,
  label
}: {
  tone: BadgeTone;
  label: string;
}) {
  const map: Record<BadgeTone, { cls: string; icon: React.ReactNode }> = {
    success: {
      cls: "bg-[var(--success-soft)] text-[var(--leaf)] border-[var(--leaf)]/20",
      icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
    },
    warning: {
      cls: "bg-[var(--warning-soft)] text-[var(--warning)] border-[var(--warning)]/25",
      icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
    },
    danger: {
      cls: "bg-[var(--error-soft)] text-[var(--error)] border-[var(--error)]/25",
      icon: <XCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
    },
    info: {
      cls: "bg-[var(--bg-subtle)] text-[var(--forest)] border-[var(--forest)]/20",
      icon: <Info className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
    },
    neutral: {
      cls: "bg-[var(--bg-subtle)] text-[var(--muted)] border-[var(--border)]",
      icon: <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
    }
  };

  const cfg = map[tone];
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-0.5 text-xs font-medium ${cfg.cls}`}
    >
      {cfg.icon}
      <span className="truncate">{label}</span>
    </span>
  );
}

export function FreshnessTag({
  source,
  timestampLabel,
  stale = false
}: {
  source: string;
  timestampLabel: string;
  stale?: boolean;
}) {
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs text-[var(--muted)]">
      <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
      <span className="font-medium text-[var(--ink)]">{source}</span>
      <span aria-hidden="true">·</span>
      <span className={stale ? "font-medium text-[var(--warning)]" : ""}>
        {timestampLabel}
      </span>
    </span>
  );
}

export function AlertBanner({
  tone,
  title,
  children
}: {
  tone: "warning" | "danger" | "error" | "info" | "success";
  title?: string;
  children: React.ReactNode;
}) {
  const normalizedTone = tone === "error" ? "danger" : tone;
  const styles = {
    warning: "border-[var(--warning)]/30 bg-[var(--warning-soft)] text-[var(--ink)]",
    danger: "border-[var(--error)]/30 bg-[var(--error-soft)] text-[var(--ink)]",
    info: "border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--ink)]",
    success: "border-[var(--leaf)]/30 bg-[var(--success-soft)] text-[var(--ink)]"
  };

  const iconColor = {
    warning: "text-[var(--warning)]",
    danger: "text-[var(--error)]",
    info: "text-[var(--forest)]",
    success: "text-[var(--leaf)]"
  };

  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-[10px] border px-4 py-3 text-sm ${styles[normalizedTone]}`}
    >
      <div className={`mt-0.5 shrink-0 ${iconColor[normalizedTone]}`}>
        {normalizedTone === "danger" ? (
          <XCircle className="h-4 w-4" strokeWidth={1.75} />
        ) : normalizedTone === "warning" ? (
          <AlertTriangle className="h-4 w-4" strokeWidth={1.75} />
        ) : normalizedTone === "success" ? (
          <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
        ) : (
          <Info className="h-4 w-4" strokeWidth={1.75} />
        )}
      </div>
      <div className="min-w-0 flex-1 leading-relaxed">
        {title && <p className="font-semibold">{title}</p>}
        <div className="text-[var(--muted)] [&_strong]:text-[var(--ink)]">{children}</div>
      </div>
    </div>
  );
}

export function ToastBanner({
  open,
  tone = "success",
  message,
  onClose
}: {
  open: boolean;
  tone?: "success" | "warning" | "danger" | "info";
  message: string | null;
  onClose: () => void;
}) {
  if (!open || !message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 right-4 z-50 max-w-sm lg:bottom-6"
    >
      <Card elevated className="flex items-start gap-3 p-3.5">
        <span
          className={`mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full ${
            tone === "success"
              ? "bg-[var(--leaf)]"
              : tone === "danger"
                ? "bg-[var(--error)]"
                : tone === "warning"
                  ? "bg-[var(--warning)]"
                  : "bg-[var(--forest)]"
          }`}
        />
        <p className="flex-1 text-sm text-[var(--ink)]">{message}</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss notification"
          className="rounded p-1 text-[var(--muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)]"
        >
          <X className="h-4 w-4" />
        </button>
      </Card>
    </div>
  );
}

export function TooltipNote({
  label,
  content
}: {
  label: string;
  content: string;
}) {
  return (
    <span className="group relative inline-flex items-center">
      <button
        type="button"
        aria-label={label}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)] focus-ring"
      >
        <Info className="h-3.5 w-3.5" strokeWidth={1.75} />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none invisible absolute bottom-full left-1/2 z-40 mb-2 w-60 -translate-x-1/2 rounded-[8px] border border-[var(--border)] bg-[var(--ink)] px-3 py-2 text-xs leading-relaxed text-[var(--bg-canvas)] opacity-0 shadow-md transition-opacity group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
      >
        {content}
      </span>
    </span>
  );
}

export function FieldInput({
  label,
  hint,
  error,
  className = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string | null;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-medium text-[var(--ink)]">{label}</span>
      <input
        className={`w-full min-h-[44px] rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus-ring tabular-nums transition-colors ${
          error ? "border-[var(--error)]" : ""
        } ${className}`}
        {...props}
      />
      {error ? (
        <span className="block text-xs text-[var(--error)]">{error}</span>
      ) : hint ? (
        <span className="block text-xs text-[var(--muted)]">{hint}</span>
      ) : null}
    </label>
  );
}

export function CurrencyInput({
  label,
  valueRupees,
  onChangeRupees,
  hint,
  min = 0,
  step = 100
}: {
  label: string;
  valueRupees: number;
  onChangeRupees: (next: number) => void;
  hint?: string;
  min?: number;
  step?: number;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-medium text-[var(--ink)]">{label}</span>
      <div className="flex min-h-[44px] items-center rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 focus-within:outline-2 focus-within:outline-[var(--forest)]">
        <span className="mr-2 text-sm font-medium text-[var(--muted)]">₹</span>
        <input
          type="number"
          inputMode="numeric"
          min={min}
          step={step}
          value={valueRupees}
          onChange={(e) => onChangeRupees(Math.max(min, Number(e.target.value) || 0))}
          className="w-full bg-transparent text-base font-semibold tabular-nums text-[var(--ink)] outline-none"
        />
      </div>
      {hint && <span className="block text-xs text-[var(--muted)]">{hint}</span>}
    </label>
  );
}

export function QuantitySelector({
  label,
  value,
  onChange,
  min = 1,
  max = 10000,
  unitLabel = "bags",
  hint
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  unitLabel?: string;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-medium text-[var(--ink)]">{label}</span>
      <div className="flex min-h-[44px] items-center overflow-hidden rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)]">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          aria-label={`Decrease ${label}`}
          className="flex h-[44px] w-11 shrink-0 items-center justify-center border-r border-[var(--border)] text-base font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)] focus-ring"
        >
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value}
          onChange={(e) =>
            onChange(Math.min(max, Math.max(min, Number(e.target.value) || min)))
          }
          className="min-w-0 flex-1 bg-transparent px-1 text-center text-base font-semibold tabular-nums text-[var(--ink)] outline-none"
        />
        <span className="hidden pr-2 text-xs text-[var(--muted)] sm:inline">
          {unitLabel}
        </span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          aria-label={`Increase ${label}`}
          className="flex h-[44px] w-11 shrink-0 items-center justify-center border-l border-[var(--border)] text-base font-medium text-[var(--ink)] hover:bg-[var(--bg-subtle)] focus-ring"
        >
          +
        </button>
      </div>
      {hint && <span className="block text-xs text-[var(--muted)]">{hint}</span>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="p-8 text-center">
      <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--muted)]">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-[var(--ink)]">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-[var(--muted)]">
        {description}
      </p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </Card>
  );
}

export function SkeletonBlock({
  lines = 3,
  className = ""
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div className={`animate-pulse space-y-2.5 ${className}`}>
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className="h-3.5 rounded bg-[var(--border)]"
          style={{ width: idx === lines - 1 ? "64%" : "100%" }}
        />
      ))}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  danger = false
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
    >
      <Card elevated className="w-full max-w-md p-6">
        <h2 className="text-lg font-semibold text-[var(--ink)]">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
          {description}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </Card>
    </div>
  );
}

export function BottomSheet({
  open,
  title,
  subtitle,
  onClose,
  children
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-[16px] border border-[var(--border)] bg-[var(--bg-surface)] p-5 pb-8 sm:max-w-lg sm:rounded-[14px] sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div>
            <h2 className="text-lg font-semibold text-[var(--ink)]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[var(--muted)]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-[8px] text-[var(--muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)] focus-ring"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
