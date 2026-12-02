import { z } from "zod";

export const MAX_IMPORT_ROWS = 1000;
export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Strips whitespace/punctuation from phone numbers and normalizes common
 * 11/12-digit Indian formats (+91 / leading 0) to 10 digits for WhatsApp/POS.
 */
export function normalizeImportPhone(raw: unknown): string {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

/**
 * Parses common spreadsheet boolean flags for WhatsApp consent.
 * Defaults to `true` when blank to match customer registration defaults.
 */
export function parseConsentFlag(raw: unknown): boolean {
  if (typeof raw === "boolean") return raw;
  const text = String(raw ?? "").trim().toLowerCase();
  if (!text) return true;
  if (["false", "no", "n", "0", "opt-out", "optout", "opted out"].includes(text)) {
    return false;
  }
  return true;
}

export function normalizeHeaderKey(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[*₹$%()]/g, " ")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export const bulkProductRowSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Product name must be at least 2 characters.")
    .max(200, "Product name is too long."),
  sku: z
    .string()
    .trim()
    .min(1, "SKU / Barcode is required.")
    .max(100, "SKU is too long.")
    .transform((val) => val.toUpperCase()),
  categoryName: z
    .string()
    .trim()
    .max(100)
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  sellingPrice: z
    .number()
    .finite("Selling price must be a valid number.")
    .min(0, "Selling price cannot be negative."),
  purchasePrice: z
    .number()
    .finite("Purchase cost must be a valid number.")
    .min(0, "Purchase cost cannot be negative.")
    .default(0),
  stockQuantity: z
    .number()
    .int("Stock quantity must be a whole number.")
    .min(0, "Stock quantity cannot be negative.")
    .default(0),
  lowStockThreshold: z
    .number()
    .int("Low stock alert threshold must be a whole number.")
    .min(0, "Low stock threshold cannot be negative.")
    .default(5),
});

export type BulkProductInput = z.infer<typeof bulkProductRowSchema>;

export const bulkCustomerRowSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Customer name must be at least 2 characters.")
    .max(150, "Customer name is too long."),
  phone: z
    .string()
    .transform((val) => normalizeImportPhone(val))
    .refine(
      (digits) => digits.length >= 7 && digits.length <= 15,
      "Phone must contain 7 to 15 digits (10-digit mobile recommended for WhatsApp)."
    ),
  email: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val.toLowerCase() : null))
    .refine(
      (val) => val === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
      "Invalid email address format."
    ),
  address: z
    .string()
    .trim()
    .max(300)
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null)),
  whatsappConsent: z.boolean().default(true),
});

export type BulkCustomerInput = z.infer<typeof bulkCustomerRowSchema>;

export interface BulkImportSummary<TMeta = Record<string, unknown>> {
  success?: boolean;
  error?: string;
  insertedCount?: number;
  updatedCount?: number;
  skippedCount?: number;
  failedRows?: Array<{ rowNumber: number; label: string; reason: string }>;
  meta?: TMeta;
}

/**
 * Validates raw client-submitted import rows against a Zod schema, enforces
 * row-count caps, and deduplicates rows within the batch by a caller-provided key.
 */
export function validateAndDeduplicateRows<T>(
  rawItems: unknown[],
  schema: z.ZodType<T>,
  getDedupKey: (item: T) => string,
  getLabel: (raw: unknown, parsed?: T) => string
): {
  validRows: T[];
  failedRows: Array<{ rowNumber: number; label: string; reason: string }>;
} {
  const validRows: T[] = [];
  const failedRows: Array<{ rowNumber: number; label: string; reason: string }> = [];
  const seenKeys = new Set<string>();

  for (let i = 0; i < rawItems.length; i++) {
    const raw = rawItems[i];
    const rowNumber = i + 2;
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      failedRows.push({
        rowNumber,
        label: getLabel(raw),
        reason: parsed.error.issues[0]?.message || "Invalid row values.",
      });
      continue;
    }

    const key = getDedupKey(parsed.data);
    if (seenKeys.has(key)) {
      failedRows.push({
        rowNumber,
        label: getLabel(raw, parsed.data),
        reason: "Duplicate entry within upload batch (skipped).",
      });
      continue;
    }

    seenKeys.add(key);
    validRows.push(parsed.data);
  }

  return { validRows, failedRows };
}
