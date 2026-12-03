import {
  DEFAULT_BUSINESS_CURRENCY,
  DEFAULT_BUSINESS_TIMEZONE,
} from "./categories/registry";

export function formatCurrency(
  amount: number | string | null | undefined,
  currency: string = DEFAULT_BUSINESS_CURRENCY
): string {
  const num = typeof amount === "string" ? parseFloat(amount) : (amount ?? 0);
  const safeNum = Number.isFinite(num) ? num : 0;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || DEFAULT_BUSINESS_CURRENCY,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeNum);
  } catch {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: DEFAULT_BUSINESS_CURRENCY,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeNum);
  }
}

export function formatDate(
  dateString: string | null | undefined,
  timeZone: string = DEFAULT_BUSINESS_TIMEZONE
): string {
  if (!dateString) return "-";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "-";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: timeZone || DEFAULT_BUSINESS_TIMEZONE,
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: DEFAULT_BUSINESS_TIMEZONE,
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(date);
  }
}

export function formatShortDate(
  dateString: string | null | undefined,
  timeZone: string = DEFAULT_BUSINESS_TIMEZONE
): string {
  if (!dateString) return "-";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "-";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: timeZone || DEFAULT_BUSINESS_TIMEZONE,
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: DEFAULT_BUSINESS_TIMEZONE,
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(date);
  }
}

export function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(" ");
}

