import React from "react";

interface BrandLogoProps {
  compact?: boolean;
  monochrome?: boolean;
  inverted?: boolean;
  className?: string;
}

/**
 * Minimal vector brand mark: a poised Guntur chilli silhouette intersected by a
 * calm decision ledger axis. Works at 16px favicon, monochrome, and light/dark UI.
 */
export function BrandMark({
  className = "h-7 w-7",
  monochrome = false,
  inverted = false
}: {
  className?: string;
  monochrome?: boolean;
  inverted?: boolean;
}) {
  const stemColor = monochrome
    ? "currentColor"
    : inverted
      ? "#DCE5D9"
      : "#243D30";
  const bodyColor = monochrome
    ? "currentColor"
    : inverted
      ? "#E26A62"
      : "#A52A24";
  const axisColor = monochrome
    ? "currentColor"
    : inverted
      ? "#F2EFE7"
      : "#1C211D";

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Crisp stem */}
      <path
        d="M17.2 6.8C18.3 5 20.4 4.3 22.3 5.1"
        stroke={stemColor}
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Calyx collar */}
      <path
        d="M15.4 8.2C16.7 7.6 18.6 7.8 19.6 8.8"
        stroke={stemColor}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      {/* Minimal tapered chilli silhouette */}
      <path
        d="M18.6 8.6C21.5 9.4 22.8 12.6 21.3 16.9C19.6 21.8 14.8 25.5 9.1 26.5C8.35 26.63 7.9 25.8 8.38 25.18C11.55 21.15 13.3 17.05 13.95 12.95C14.4 10.1 16.15 7.95 18.6 8.6Z"
        fill={bodyColor}
      />
      {/* Decision horizon axis */}
      <path
        d="M6.5 17.5H12.5M19.8 17.5H25.5"
        stroke={axisColor}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="25.5" cy="17.5" r="1.4" fill={stemColor} />
    </svg>
  );
}

export function BrandLogo({
  compact = false,
  monochrome = false,
  inverted = false,
  className = ""
}: BrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <BrandMark
        className="h-7 w-7 shrink-0"
        monochrome={monochrome}
        inverted={inverted}
      />
      {!compact && (
        <span className="inline-flex flex-col leading-none">
          <span
            className={`text-[17px] font-semibold tracking-tight ${
              inverted ? "text-[#FAF8F3]" : "text-[var(--ink)]"
            }`}
          >
            Mirchi
            <span
              className={
                monochrome
                  ? ""
                  : inverted
                    ? "text-[#F38C85]"
                    : "text-[var(--mirchi)]"
              }
            >
              IQ
            </span>
          </span>
        </span>
      )}
    </span>
  );
}

/**
 * Custom minimal vector representation of a Guntur chilli sack (for HoldTheHeat allocation).
 */
export function ChilliSackIcon({
  variant = "store",
  className = "h-7 w-6"
}: {
  variant?: "sell" | "store" | "pledged" | "neutral";
  className?: string;
}) {
  const stroke =
    variant === "sell"
      ? "var(--mirchi)"
      : variant === "store"
        ? "var(--leaf)"
        : variant === "pledged"
          ? "var(--warning)"
          : "var(--muted)";
  const fill =
    variant === "sell"
      ? "var(--mirchi-soft)"
      : variant === "store"
        ? "var(--success-soft)"
        : variant === "pledged"
          ? "var(--warning-soft)"
          : "var(--bg-subtle)";

  return (
    <svg viewBox="0 0 28 34" fill="none" aria-hidden="true" className={className}>
      {/* Tied neck */}
      <path
        d="M9.5 4.5C11 3.2 17 3.2 18.5 4.5L16.8 8.5H11.2L9.5 4.5Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Twine tie */}
      <path
        d="M10.2 8.5H17.8"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      {/* Sack body */}
      <path
        d="M10.8 8.5C6.8 11.2 4.5 16.2 4.5 22.8C4.5 27.6 7.2 30.5 14 30.5C20.8 30.5 23.5 27.6 23.5 22.8C23.5 16.2 21.2 11.2 17.2 8.5"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Tiny chilli stencil inside sack */}
      <path
        d="M15.4 15.2C16.9 15.7 17.5 17.4 16.7 19.6C15.9 22 13.7 23.8 11.2 24.1C12.5 22.1 13.3 20 13.6 17.6C13.8 16 14.5 14.9 15.4 15.2Z"
        fill={stroke}
        fillOpacity="0.85"
      />
    </svg>
  );
}

/**
 * Subtle geometric line pattern inspired by Guntur chilli drying beds (kallam).
 */
export function DryingYardPattern({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 260"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <g stroke="currentColor" strokeWidth="0.75" opacity="0.22">
        <path d="M0 32H420M0 64H420M0 96H420M0 128H420M0 160H420M0 192H420M0 224H420" />
        <path
          d="M60 0V260M140 0V260M220 0V260M300 0V260M380 0V260"
          strokeDasharray="3 5"
        />
      </g>
      <g stroke="currentColor" strokeWidth="1.1" opacity="0.35">
        <path d="M30 64C110 64 110 128 190 128C270 128 270 96 350 96C380 96 400 112 420 112" />
        <circle cx="190" cy="128" r="3" fill="currentColor" />
        <circle cx="350" cy="96" r="3" fill="currentColor" />
      </g>
    </svg>
  );
}
