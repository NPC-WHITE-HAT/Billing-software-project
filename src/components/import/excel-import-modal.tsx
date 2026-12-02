"use client";

import { useRef, useState, type ChangeEvent, type DragEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { downloadSampleTemplate, type SpreadsheetParseResult } from "@/lib/import/spreadsheet";
import type { BulkImportSummary } from "@/lib/import/schemas";

export interface PreviewColumn<T> {
  key: string;
  label: string;
  align?: "left" | "right" | "center";
  render: (row: T) => ReactNode;
}

export interface ExcelImportModalProps<T, TMeta = Record<string, unknown>> {
  isOpen: boolean;
  onClose: () => void;
  businessName: string;
  title: string;
  subtitle: string;
  entityPluralLabel: string;
  duplicateKeyLabel: string;
  templateFileName: string;
  templateSheetName: string;
  templateHeaders: string[];
  sampleRows: Array<Array<string | number | boolean>>;
  previewColumns: Array<PreviewColumn<T>>;
  parseFile: (file: File) => Promise<SpreadsheetParseResult<T>>;
  onConfirmImport: (
    rows: T[],
    mode: "skip" | "update"
  ) => Promise<BulkImportSummary<TMeta>>;
  onImportSuccess?: (result: BulkImportSummary<TMeta>) => void;
}

/**
 * Reusable Excel (.xlsx) & CSV bulk-import dialog shared by Products and Customers.
 * Displays store-level isolation notice, template download, row validation preview,
 * and server-verified import counts.
 */
export default function ExcelImportModal<T, TMeta = Record<string, unknown>>({
  isOpen,
  onClose,
  businessName,
  title,
  subtitle,
  entityPluralLabel,
  duplicateKeyLabel,
  templateFileName,
  templateSheetName,
  templateHeaders,
  sampleRows,
  previewColumns,
  parseFile,
  onConfirmImport,
  onImportSuccess,
}: ExcelImportModalProps<T, TMeta>) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFileName, setSelectedFileName] = useState("");
  const [parseResult, setParseResult] = useState<SpreadsheetParseResult<T> | null>(null);
  const [duplicateMode, setDuplicateMode] = useState<"skip" | "update">("skip");
  const [isDragging, setIsDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [importing, setImporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [importSummary, setImportSummary] = useState<BulkImportSummary<TMeta> | null>(null);

  if (!isOpen) return null;

  function resetState() {
    setSelectedFileName("");
    setParseResult(null);
    setErrorMessage("");
    setImportSummary(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleClose() {
    if (importing) return;
    resetState();
    onClose();
  }

  async function processFile(file: File) {
    setErrorMessage("");
    setImportSummary(null);
    setParseResult(null);
    setSelectedFileName(file.name);
    setParsing(true);

    try {
      const parsed = await parseFile(file);
      setParseResult(parsed);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to read spreadsheet file."
      );
    } finally {
      setParsing(false);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  function handleDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  }

  async function handleDownloadTemplate() {
    setDownloadingTemplate(true);
    setErrorMessage("");
    try {
      await downloadSampleTemplate(
        templateFileName,
        templateSheetName,
        templateHeaders,
        sampleRows
      );
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to generate Excel template."
      );
    } finally {
      setDownloadingTemplate(false);
    }
  }

  async function handleImport() {
    if (!parseResult || parseResult.rows.length === 0) return;
    setImporting(true);
    setErrorMessage("");

    try {
      const result = await onConfirmImport(parseResult.rows, duplicateMode);
      if (result.error && !result.success) {
        setErrorMessage(result.error);
        return;
      }
      setImportSummary(result);
      onImportSuccess?.(result);
      router.refresh();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : `Failed to import ${entityPluralLabel}.`
      );
    } finally {
      setImporting(false);
    }
  }

  const previewRows = parseResult?.rows.slice(0, 8) || [];
  const validCount = parseResult?.rows.length || 0;
  const invalidCount = parseResult?.invalidRows.length || 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="excel-import-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="excel-import-title" className="text-lg font-bold text-slate-900">
                {title}
              </h2>
              <p className="text-xs text-slate-500">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Excel import dialog"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Store / Tenant Isolation Guarantee Banner */}
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3">
          <div className="flex items-start gap-2.5 text-xs text-blue-900">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-blue-700" aria-hidden="true" />
            <div>
              <span className="font-semibold">Shop-Isolated Import:</span>{" "}
              Uploaded {entityPluralLabel} are saved strictly to{" "}
              <span className="font-bold underline decoration-blue-400">
                {businessName}
              </span>{" "}
              only and never shared with other shop logins.
            </div>
          </div>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            disabled={downloadingTemplate}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 shadow-xs transition-colors hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50"
          >
            {downloadingTemplate ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Download Sample Excel</span>
          </button>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Import Result Summary */}
        {importSummary?.success && (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>Import completed for {businessName}</span>
            </div>
            <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="rounded-lg bg-white px-3 py-2 border border-emerald-200">
                <div className="text-slate-500">Created</div>
                <div className="font-mono text-base font-bold text-emerald-700">
                  {importSummary.insertedCount ?? 0}
                </div>
              </div>
              <div className="rounded-lg bg-white px-3 py-2 border border-emerald-200">
                <div className="text-slate-500">Updated</div>
                <div className="font-mono text-base font-bold text-blue-700">
                  {importSummary.updatedCount ?? 0}
                </div>
              </div>
              <div className="rounded-lg bg-white px-3 py-2 border border-emerald-200">
                <div className="text-slate-500">Skipped</div>
                <div className="font-mono text-base font-bold text-amber-700">
                  {importSummary.skippedCount ?? 0}
                </div>
              </div>
              <div className="rounded-lg bg-white px-3 py-2 border border-emerald-200">
                <div className="text-slate-500">Invalid / Failed</div>
                <div className="font-mono text-base font-bold text-red-700">
                  {(importSummary.failedRows?.length ?? 0) + invalidCount}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Dropzone / File Picker */}
        {!importSummary?.success && (
          <div className="mt-4 space-y-4">
            <label
              htmlFor="excel-upload-input"
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors focus-within:ring-2 focus-within:ring-blue-500 ${
                isDragging
                  ? "border-blue-500 bg-blue-50/70"
                  : "border-slate-300 bg-slate-50/60 hover:border-blue-400 hover:bg-slate-50"
              }`}
            >
              <Upload className="h-7 w-7 text-slate-400 mb-2" aria-hidden="true" />
              <span className="text-sm font-semibold text-slate-800">
                {selectedFileName
                  ? selectedFileName
                  : "Click to choose an Excel (.xlsx) or CSV (.csv) file"}
              </span>
              <span className="mt-1 text-xs text-slate-500">
                Drag and drop here &bull; Up to 1,000 rows (max 5 MB)
              </span>
              <input
                ref={fileInputRef}
                id="excel-upload-input"
                name="spreadsheet"
                type="file"
                accept=".xlsx,.csv"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            {parsing && (
              <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" aria-hidden="true" />
                <span>Reading &amp; validating spreadsheet rows…</span>
              </div>
            )}

            {/* Duplicate Strategy */}
            {parseResult && (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                  <div>
                    <span className="font-semibold text-slate-800">
                      Parsed {parseResult.totalDataRows} rows:
                    </span>{" "}
                    <span className="font-semibold text-emerald-700">
                      {validCount} valid
                    </span>
                    {invalidCount > 0 && (
                      <span className="ml-2 font-semibold text-amber-700">
                        &bull; {invalidCount} skipped/invalid
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
                      <input
                        type="radio"
                        name="duplicateMode"
                        value="skip"
                        checked={duplicateMode === "skip"}
                        onChange={() => setDuplicateMode("skip")}
                        className="text-blue-600 focus:ring-blue-500"
                      />
                      <span>Skip existing {duplicateKeyLabel}</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
                      <input
                        type="radio"
                        name="duplicateMode"
                        value="update"
                        checked={duplicateMode === "update"}
                        onChange={() => setDuplicateMode("update")}
                        className="text-blue-600 focus:ring-blue-500"
                      />
                      <span>Update existing</span>
                    </label>
                  </div>
                </div>

                {/* Preview Valid Rows */}
                {previewRows.length > 0 && (
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-200 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <span>Preview (First {previewRows.length} Valid Rows)</span>
                      {validCount > previewRows.length && (
                        <span>+{validCount - previewRows.length} more rows</span>
                      )}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-white text-[11px] font-semibold text-slate-500">
                            {previewColumns.map((col) => (
                              <th
                                key={col.key}
                                className={`px-3 py-2 ${
                                  col.align === "right"
                                    ? "text-right"
                                    : col.align === "center"
                                    ? "text-center"
                                    : "text-left"
                                }`}
                              >
                                {col.label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {previewRows.map((row, idx) => (
                            <tr key={idx} className="bg-white">
                              {previewColumns.map((col) => (
                                <td
                                  key={col.key}
                                  className={`px-3 py-2 text-slate-700 ${
                                    col.align === "right"
                                      ? "text-right"
                                      : col.align === "center"
                                      ? "text-center"
                                      : "text-left"
                                  }`}
                                >
                                  {col.render(row)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Invalid Row Issues */}
                {parseResult.invalidRows.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    <div className="font-semibold mb-1">
                      Rows with validation issues (will not be imported):
                    </div>
                    <ul className="max-h-28 overflow-y-auto space-y-1">
                      {parseResult.invalidRows.slice(0, 20).map((issue, idx) => (
                        <li key={idx}>
                          <span className="font-mono font-semibold">
                            Row {issue.rowNumber}
                          </span>{" "}
                          ({issue.label}): {issue.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
          {importSummary?.success ? (
            <>
              <button
                type="button"
                onClick={resetState}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                Upload Another File
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                Done
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleClose}
                disabled={importing}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImport}
                disabled={importing || parsing || validCount === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {importing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Importing…</span>
                  </>
                ) : (
                  <>
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Import {validCount > 0 ? `${validCount} ` : ""}
                      {entityPluralLabel}
                    </span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
