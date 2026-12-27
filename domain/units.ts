import type { Grams, Paise, QuoteUnit } from "./types";

export const GRAMS_PER_KG = 1_000;
export const GRAMS_PER_QUINTAL = 100_000;
export const PAISE_PER_RUPEE = 100;

export function rupeesToPaise(rupees: number): Paise {
  if (!Number.isFinite(rupees)) {
    throw new Error("Invalid rupee amount");
  }
  return Math.round(rupees * PAISE_PER_RUPEE);
}

export function paiseToRupees(paise: Paise): number {
  return paise / PAISE_PER_RUPEE;
}

export function kgToGrams(kg: number): Grams {
  if (!Number.isFinite(kg) || kg < 0) {
    throw new Error("Invalid kilogram weight");
  }
  return Math.round(kg * GRAMS_PER_KG);
}

export function gramsToKg(grams: Grams): number {
  return grams / GRAMS_PER_KG;
}

export function gramsToQuintals(grams: Grams): number {
  return grams / GRAMS_PER_QUINTAL;
}

export function normalizeQuoteToPerQtlPaise(
  enteredQuotePaise: Paise,
  unit: QuoteUnit
): Paise {
  if (unit === "per_qtl") {
    return Math.round(enteredQuotePaise);
  }
  // 1 quintal = 100 kg
  return Math.round(enteredQuotePaise * 100);
}

export function perQtlPaiseToPerKgPaise(perQtlPaise: Paise): Paise {
  return Math.round(perQtlPaise / 100);
}

/**
 * Formats integer paise in Indian rupee format (e.g. ₹1,25,074).
 */
export function formatINR(paise: Paise, options?: { showSign?: boolean }): string {
  const roundedRupees = Math.round(paise / PAISE_PER_RUPEE);
  const absRupees = Math.abs(roundedRupees);
  const formatted = absRupees.toLocaleString("en-IN");
  if (roundedRupees < 0) {
    return `-₹${formatted}`;
  }
  if (options?.showSign && roundedRupees > 0) {
    return `+₹${formatted}`;
  }
  return `₹${formatted}`;
}

export interface TenfoldCheckResult {
  flagged: boolean;
  reason: "tenfold_change" | "unit_mismatch_high_kg" | "unit_mismatch_low_qtl" | null;
  messageEn: string | null;
  messageTe: string | null;
}

/**
 * Page 5 requirement: Flag a tenfold unit change (e.g., entering ₹1,400/kg or ₹140/qtl,
 * or changing a previous input by ~10x) and ask for confirmation before proceeding.
 */
export function detectTenfoldUnitJump(
  previousRupees: number | null,
  currentRupees: number,
  unit: QuoteUnit
): TenfoldCheckResult {
  if (!Number.isFinite(currentRupees) || currentRupees <= 0) {
    return { flagged: false, reason: null, messageEn: null, messageTe: null };
  }

  if (previousRupees !== null && previousRupees > 0) {
    const ratio = currentRupees / previousRupees;
    if ((ratio >= 8.5 && ratio <= 12) || (ratio >= 0.08 && ratio <= 0.12)) {
      return {
        flagged: true,
        reason: "tenfold_change",
        messageEn: `Your quote changed roughly 10x (from ₹${previousRupees.toLocaleString("en-IN")} to ₹${currentRupees.toLocaleString("en-IN")}). Please confirm the unit (${unit === "per_kg" ? "per kg" : "per quintal"}).`,
        messageTe: `మీరు నమోదు చేసిన ధర దాదాపు 10 రెట్లు మారింది (₹${previousRupees.toLocaleString("en-IN")} నుండి ₹${currentRupees.toLocaleString("en-IN")}). దయచేసి యూనిట్ (${unit === "per_kg" ? "కిలోకు" : "క్వింటాలుకు"}) నిర్ధారించండి.`
      };
    }
  }

  if (unit === "per_kg" && currentRupees >= 1000) {
    return {
      flagged: true,
      reason: "unit_mismatch_high_kg",
      messageEn: `₹${currentRupees.toLocaleString("en-IN")} per kg equals ₹${(currentRupees * 100).toLocaleString("en-IN")} per quintal. Did you mean per quintal?`,
      messageTe: `కిలోకు ₹${currentRupees.toLocaleString("en-IN")} అంటే క్వింటాలుకు ₹${(currentRupees * 100).toLocaleString("en-IN")} అవుతుంది. మీరు క్వింటాలు ధర వేశారా?`
    };
  }

  if (unit === "per_qtl" && currentRupees > 0 && currentRupees <= 500) {
    return {
      flagged: true,
      reason: "unit_mismatch_low_qtl",
      messageEn: `₹${currentRupees.toLocaleString("en-IN")} per quintal equals ₹${(currentRupees / 100).toFixed(2)} per kg. Did you mean per kg?`,
      messageTe: `క్వింటాలుకు ₹${currentRupees.toLocaleString("en-IN")} అంటే కిలోకు ₹${(currentRupees / 100).toFixed(2)} మాత్రమే. మీరు కిలో ధర వేశారా?`
    };
  }

  return { flagged: false, reason: null, messageEn: null, messageTe: null };
}
