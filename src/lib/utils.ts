import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { CURRENCY_SYMBOL, DEFAULT_CURRENCY, getCurrencyMeta } from "./constants";

let activeCurrencyCode = DEFAULT_CURRENCY;
let activeCurrencySymbol = CURRENCY_SYMBOL;
let activeCurrencyLocale = "en-PK";

export function setActiveCurrency(code?: string | null, symbol?: string | null): void {
  const meta = getCurrencyMeta(code, symbol);
  activeCurrencyCode = meta.code;
  activeCurrencySymbol = meta.symbol;
  activeCurrencyLocale = meta.locale;
}

export function getCurrencySymbol(): string {
  return activeCurrencySymbol;
}

export function getCurrencyCode(): string {
  return activeCurrencyCode;
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, symbolOverride?: string): string {
  const symbol = symbolOverride?.trim() || activeCurrencySymbol;
  return `${symbol} ${amount.toLocaleString(activeCurrencyLocale)}`;
}

export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString("en-PK", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(date: Date | string): string {
  return new Date(date).toLocaleDateString("en-PK", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function generateCustomerId(sequence: number): string {
  return `MO-C-${String(sequence).padStart(4, "0")}`;
}

export function generateOrderNumber(sequence: number): string {
  const year = new Date().getFullYear();
  return `MO-${year}-${String(sequence).padStart(4, "0")}`;
}

export function generatePaymentId(sequence: number): string {
  return `MO-P-${String(sequence).padStart(4, "0")}`;
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

/**
 * Safely parses any pieces/quantity string or number into a numeric multiplier for price calculations.
 * Supports fractions (e.g., "1/2" -> 0.5, "2/1" -> 2), leading numbers ("2 pcs" -> 2), or defaults to 1 for text-only.
 */
export function parseQuantityMultiplier(val: unknown): number {
  if (val === undefined || val === null || val === "") return 1;
  if (typeof val === "number") return isNaN(val) || val <= 0 ? 1 : val;
  const s = String(val).trim();
  if (!s) return 1;

  // Fractions like "1/2", "2/1", "3/4"
  const fractionMatch = s.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  if (fractionMatch) {
    const num = parseFloat(fractionMatch[1]);
    const den = parseFloat(fractionMatch[2]);
    if (den && den > 0) {
      const res = num / den;
      return res > 0 ? res : 1;
    }
  }

  // Leading numbers like "2", "2.5", "2 pcs", "2 pairs"
  const numMatch = s.match(/^(\d+(?:\.\d+)?)/);
  if (numMatch) {
    const num = parseFloat(numMatch[1]);
    if (!isNaN(num) && num > 0) return num;
  }

  // Text-only fallback (e.g. "single", "pair", "N/A")
  return 1;
}
