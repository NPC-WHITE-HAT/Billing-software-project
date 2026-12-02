"use client";

import {
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_ROWS,
  bulkCustomerRowSchema,
  bulkProductRowSchema,
  normalizeHeaderKey,
  normalizeImportPhone,
  parseConsentFlag,
  type BulkCustomerInput,
  type BulkProductInput,
} from "./schemas";

export interface ParsedRowIssue {
  rowNumber: number;
  label: string;
  reason: string;
}

export interface SpreadsheetParseResult<T> {
  rows: T[];
  invalidRows: ParsedRowIssue[];
  duplicateInFileCount: number;
  totalDataRows: number;
}

/**
 * Parses RFC-4180 style CSV text into trimmed rows, handling quoted fields,
 * escaped quotes, and UTF-8 BOMs.
 */
export function parseCsvText(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r") {
      if (text[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) {
    rows.push(row);
  }
  return rows;
}

function cellToString(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function parseNumericCell(raw: string, fallback?: number): number {
  if (!raw) return fallback ?? NaN;
  const cleaned = raw.replace(/[₹$,\s]/g, "");
  return Number(cleaned);
}

function parseIntCell(raw: string, fallback: number): number {
  if (!raw) return fallback;
  const cleaned = raw.replace(/[,\s]/g, "");
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.floor(num) : NaN;
}

function resolveColumnIndex(headers: string[], aliases: string[]): number {
  for (const alias of aliases) {
    const idx = headers.indexOf(alias);
    if (idx !== -1) return idx;
  }
  return -1;
}

/**
 * Reads an uploaded `.xlsx` or `.csv` file in the browser using dynamic imports
 * so the parser bundle is only fetched when a shopkeeper opens/uses import.
 */
async function readSpreadsheetMatrix(file: File): Promise<string[][]> {
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    throw new Error("File is too large. Maximum allowed file size is 5 MB.");
  }

  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith(".xls")) {
    throw new Error(
      "Legacy .xls format is not supported. Please save your spreadsheet as .xlsx or .csv and re-upload."
    );
  }

  if (lowerName.endsWith(".csv")) {
    const text = await file.text();
    return parseCsvText(text);
  }

  if (lowerName.endsWith(".xlsx") || lowerName.endsWith(".xlsm")) {
    const { readSheet } = await import("read-excel-file/browser");
    const sheetRows = await readSheet(file);
    return sheetRows
      .map((r) => r.map(cellToString))
      .filter((r) => r.some((cell) => cell.length > 0));
  }

  throw new Error("Unsupported file type. Please upload an Excel (.xlsx) or CSV (.csv) file.");
}

function parseRowsWithMapper<T>(
  matrix: string[][],
  requiredHeaderCheck: (headers: string[]) => string | null,
  mapAndValidateRow: (
    cells: string[],
    headers: string[]
  ) => { ok: true; value: T; dedupKey: string; label: string } | { ok: false; label: string; reason: string }
): SpreadsheetParseResult<T> {
  if (matrix.length < 2) {
    throw new Error(
      "Spreadsheet must include a header row and at least one data row."
    );
  }

  const normalizedHeaders = matrix[0].map(normalizeHeaderKey);
  const headerError = requiredHeaderCheck(normalizedHeaders);
  if (headerError) {
    throw new Error(headerError);
  }

  const dataRows = matrix.slice(1);
  if (dataRows.length > MAX_IMPORT_ROWS) {
    throw new Error(
      `Too many rows (${dataRows.length}). Please upload up to ${MAX_IMPORT_ROWS} rows per file.`
    );
  }

  const seenKeys = new Set<string>();
  const rows: T[] = [];
  const invalidRows: ParsedRowIssue[] = [];
  let duplicateInFileCount = 0;

  for (let i = 0; i < dataRows.length; i++) {
    const rowNumber = i + 2; // 1-based Excel row index including header
    const mapped = mapAndValidateRow(dataRows[i], normalizedHeaders);
    if (!mapped.ok) {
      invalidRows.push({ rowNumber, label: mapped.label, reason: mapped.reason });
      continue;
    }
    if (seenKeys.has(mapped.dedupKey)) {
      duplicateInFileCount++;
      invalidRows.push({
        rowNumber,
        label: mapped.label,
        reason: "Duplicate entry inside this file (skipped).",
      });
      continue;
    }
    seenKeys.add(mapped.dedupKey);
    rows.push(mapped.value);
  }

  return {
    rows,
    invalidRows,
    duplicateInFileCount,
    totalDataRows: dataRows.length,
  };
}

export async function parseProductSpreadsheet(
  file: File
): Promise<SpreadsheetParseResult<BulkProductInput>> {
  const matrix = await readSpreadsheetMatrix(file);

  let colIdx: {
    name: number;
    sku: number;
    category: number;
    sellingPrice: number;
    purchasePrice: number;
    stockQuantity: number;
    lowStockThreshold: number;
  } | null = null;

  return parseRowsWithMapper(
    matrix,
    (headers) => {
      colIdx = {
        name: resolveColumnIndex(headers, ["product_name", "name", "item_name", "title", "product"]),
        sku: resolveColumnIndex(headers, ["sku", "sku_barcode", "sku_code", "barcode", "item_code", "code"]),
        category: resolveColumnIndex(headers, ["category", "category_name", "group"]),
        sellingPrice: resolveColumnIndex(headers, ["selling_price", "price", "sale_price", "mrp", "rate"]),
        purchasePrice: resolveColumnIndex(headers, ["purchase_cost", "purchase_price", "cost_price", "cost", "buying_price"]),
        stockQuantity: resolveColumnIndex(headers, ["stock_quantity", "stock", "qty", "quantity", "opening_stock"]),
        lowStockThreshold: resolveColumnIndex(headers, ["low_stock_alert_threshold", "low_stock_threshold", "low_stock_alert", "min_stock", "threshold"]),
      };
      if (colIdx.name === -1 || colIdx.sku === -1 || colIdx.sellingPrice === -1) {
        return "Missing required columns. Download the sample template or include: Product Name, SKU, Selling Price.";
      }
      return null;
    },
    (cells) => {
      const idx = colIdx!;
      const rawName = cells[idx.name] || "";
      const rawSku = cells[idx.sku] || "";
      const parsed = bulkProductRowSchema.safeParse({
        name: rawName,
        sku: rawSku,
        categoryName: idx.category >= 0 ? cells[idx.category] || "" : null,
        sellingPrice: parseNumericCell(cells[idx.sellingPrice] || ""),
        purchasePrice: idx.purchasePrice >= 0 ? parseNumericCell(cells[idx.purchasePrice] || "", 0) : 0,
        stockQuantity: idx.stockQuantity >= 0 ? parseIntCell(cells[idx.stockQuantity] || "", 0) : 0,
        lowStockThreshold: idx.lowStockThreshold >= 0 ? parseIntCell(cells[idx.lowStockThreshold] || "", 5) : 5,
      });

      const label = rawSku || rawName || "Unnamed row";
      if (!parsed.success) {
        return {
          ok: false,
          label,
          reason: parsed.error.issues[0]?.message || "Invalid product row.",
        };
      }
      return {
        ok: true,
        value: parsed.data,
        dedupKey: parsed.data.sku,
        label: `${parsed.data.name} (${parsed.data.sku})`,
      };
    }
  );
}

export async function parseCustomerSpreadsheet(
  file: File
): Promise<SpreadsheetParseResult<BulkCustomerInput>> {
  const matrix = await readSpreadsheetMatrix(file);

  let colIdx: {
    name: number;
    phone: number;
    email: number;
    address: number;
    whatsappConsent: number;
  } | null = null;

  return parseRowsWithMapper(
    matrix,
    (headers) => {
      colIdx = {
        name: resolveColumnIndex(headers, ["customer_name", "name", "full_name", "client_name"]),
        phone: resolveColumnIndex(headers, ["phone", "phone_number", "mobile", "mobile_number", "whatsapp", "whatsapp_number", "contact"]),
        email: resolveColumnIndex(headers, ["email", "email_address", "mail"]),
        address: resolveColumnIndex(headers, ["address", "area", "location", "city"]),
        whatsappConsent: resolveColumnIndex(headers, ["whatsapp_consent", "consent", "whatsapp_opt_in", "opt_in"]),
      };
      if (colIdx.name === -1 || colIdx.phone === -1) {
        return "Missing required columns. Download the sample template or include: Customer Name, Phone.";
      }
      return null;
    },
    (cells) => {
      const idx = colIdx!;
      const rawName = cells[idx.name] || "";
      const rawPhone = cells[idx.phone] || "";
      const parsed = bulkCustomerRowSchema.safeParse({
        name: rawName,
        phone: rawPhone,
        email: idx.email >= 0 ? cells[idx.email] || "" : null,
        address: idx.address >= 0 ? cells[idx.address] || "" : null,
        whatsappConsent: idx.whatsappConsent >= 0 ? parseConsentFlag(cells[idx.whatsappConsent]) : true,
      });

      const label = rawName || normalizeImportPhone(rawPhone) || "Unnamed row";
      if (!parsed.success) {
        return {
          ok: false,
          label,
          reason: parsed.error.issues[0]?.message || "Invalid customer row.",
        };
      }
      return {
        ok: true,
        value: parsed.data,
        dedupKey: parsed.data.phone,
        label: `${parsed.data.name} (${parsed.data.phone})`,
      };
    }
  );
}

/**
 * Generates and downloads a formatted `.xlsx` template directly in the browser.
 */
export async function downloadSampleTemplate(
  fileName: string,
  sheetName: string,
  headers: string[],
  sampleRows: Array<Array<string | number | boolean>>
): Promise<void> {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const headerRow = headers.map((value) => ({
    value,
    fontWeight: "bold" as const,
  }));
  const dataRows = sampleRows.map((row) =>
    row.map((value) => ({
      value,
    }))
  );
  const columns = headers.map((h) => ({ width: Math.max(18, h.length + 4) }));
  await writeXlsxFile([headerRow, ...dataRows], {
    sheet: sheetName,
    columns,
  }).toFile(fileName);
}
