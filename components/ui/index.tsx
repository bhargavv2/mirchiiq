"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  XCircle
} from "lucide-react";

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "outline" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
}) {
  const base =
    "focus-ring inline-flex items-center justify-center gap-2 rounded-lg font-medium transition disabled:cursor-not-allowed disabled:opacity-50";
  const sizes = {
    sm: "min-h-[38px] px-3 py-1.5 text-xs",
    md: "min-h-[44px] px-4 py-2 text-sm",
    lg: "min-h-[48px] px-5 py-2.5 text-sm"
  };
  const variants = {
    primary: "bg-[var(--forest)] text-white hover:bg-[var(--forest-hover)]",
    secondary:
      "bg-[var(--bg-subtle)] text-[var(--ink)] border border-[var(--border)] hover:opacity-90",
    outline:
      "border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink)] hover:bg-[var(--bg-subtle)]",
    danger: "bg-[var(--mirchi)] text-white hover:opacity-90",
    ghost: "text-[var(--muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink)]"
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
  className = "",
  children
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] ${className}`}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  action
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--ink)] sm:text-2xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-sm text-[var(--muted)]">{subtitle}</p>
        )}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  sublabel,
  badge
}: {
  label: string;
  value: string;
  sublabel?: string;
  badge?: React.ReactNode;
}) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--muted)]">{label}</span>
        {badge}
      </div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-[var(--ink)]">
        {value}
      </div>
      {sublabel && (
        <div className="mt-1 text-xs text-[var(--muted)]">{sublabel}</div>
      )}
    </Card>
  );
}

export function StatusBadge({
  tone,
  label
}: {
  tone: "success" | "warning" | "error" | "neutral";
  label: string;
}) {
  const styles = {
    success:
      "bg-[var(--success-soft)] text-[var(--forest)] border-[var(--leaf)]/30",
    warning:
      "bg-[var(--warning-soft)] text-[var(--warning)] border-[var(--warning)]/30",
    error: "bg-[var(--error-soft)] text-[var(--error)] border-[var(--error)]/30",
    neutral: "bg-[var(--bg-subtle)] text-[var(--muted)] border-[var(--border)]"
  };

  const icons = {
    success: <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />,
    warning: <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />,
    error: <XCircle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />,
    neutral: <Info className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium ${styles[tone]}`}
    >
      {icons[tone]}
      <span>{label}</span>
    </span>
  );
}

export function FreshnessTag({
  status,
  label
}: {
  status: "fresh" | "stale" | "unavailable";
  label: string;
}) {
  const tone =
    status === "fresh" ? "success" : status === "stale" ? "warning" : "neutral";
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)]">
      <Clock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
      <StatusBadge tone={tone} label={label} />
    </span>
  );
}

export function AlertBanner({
  tone,
  title,
  children
}: {
  tone: "info" | "warning" | "error";
  title?: string;
  children: React.ReactNode;
}) {
  const styles = {
    info: "border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--ink)]",
    warning:
      "border-[var(--warning)]/40 bg-[var(--warning-soft)] text-[var(--ink)]",
    error: "border-[var(--error)]/40 bg-[var(--error-soft)] text-[var(--error)]"
  };

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-lg border px-4 py-3 text-sm ${styles[tone]}`}
    >
      {title && <div className="font-semibold">{title}</div>}
      <div className={title ? "mt-1 text-xs sm:text-sm" : "text-xs sm:text-sm"}>
        {children}
      </div>
    </div>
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
    <label className="block text-sm">
      <span className="font-medium text-[var(--ink)]">{label}</span>
      <input
        className={`focus-ring mt-1.5 min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] disabled:opacity-60 ${className}`}
        {...props}
      />
      {hint && !error && (
        <span className="mt-1 block text-xs text-[var(--muted)]">{hint}</span>
      )}
      {error && (
        <span className="mt-1 block text-xs font-medium text-[var(--error)]">
          {error}
        </span>
      )}
    </label>
  );
}

export function CurrencyInput({
  label,
  value,
  onChangeValue,
  hint
}: {
  label: string;
  value: number;
  onChangeValue: (val: number) => void;
  hint?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="font-medium text-[var(--ink)]">{label}</span>
      <div className="relative mt-1.5">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-[var(--muted)]"
        >
          ₹
        </span>
        <input
          type="number"
          min={0}
          value={value}
          onChange={(e) => onChangeValue(Number(e.target.value))}
          className="focus-ring min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] py-2 pl-7 pr-3 text-sm text-[var(--ink)]"
        />
      </div>
      {hint && <span className="mt-1 block text-xs text-[var(--muted)]">{hint}</span>}
    </label>
  );
}

export function QuantitySelector({
  label,
  value,
  min = 1,
  max = 5000,
  onChange
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (val: number) => void;
}) {
  return (
    <div className="text-sm">
      <span className="font-medium text-[var(--ink)]">{label}</span>
      <div className="mt-1.5 flex items-center gap-1.5">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          onClick={() => onChange(Math.max(min, value - 1))}
          className="focus-ring flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-base font-semibold text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
        >
          -
        </button>
        <input
          type="number"
          aria-label={label}
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))}
          className="focus-ring min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-center text-sm font-semibold text-[var(--ink)]"
        />
        <button
          type="button"
          aria-label={`Increase ${label}`}
          onClick={() => onChange(Math.min(max, value + 1))}
          className="focus-ring flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-base font-semibold text-[var(--ink)] hover:bg-[var(--bg-subtle)]"
        >
          +
        </button>
      </div>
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
    <Card className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--forest)]">
        {icon}
      </div>
      <h3 className="mt-3 text-base font-semibold text-[var(--ink)]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[var(--muted)]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

export function SkeletonBlock({
  className = "h-20 w-full",
  label = "Loading..."
}: {
  className?: string;
  label?: string;
}) {
  return (
    <div
      role="status"
      className={`flex items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-4 text-xs text-[var(--muted)] ${className}`}
    >
      <span className="animate-pulse">{label}</span>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = "primary",
  onConfirm,
  onCancel
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  tone?: "primary" | "danger";
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <Card className="w-full max-w-md p-5 shadow-lg">
        <h2 id="confirm-dialog-title" className="text-base font-semibold text-[var(--ink)]">
          {title}
        </h2>
        <p className="mt-2 text-sm text-[var(--muted)]">{description}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </Card>
    </div>
  );
}
