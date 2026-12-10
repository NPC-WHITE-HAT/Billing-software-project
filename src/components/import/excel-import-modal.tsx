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
} from "lucide-react";
import { downloadSampleTemplate, type SpreadsheetParseResult } from "@/lib/import/spreadsheet";
import type { BulkImportSummary } from "@/lib/import/schemas";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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
    <Dialog open={isOpen} onClose={handleClose} maxWidthClass="max-w-3xl">
      <DialogHeader
        title={
          <span className="inline-flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-[#16A34A]" />
            <span>{title}</span>
          </span>
        }
        description={subtitle}
        onClose={handleClose}
      />

      <DialogContent className="space-y-4">
        {/* Store / Tenant Isolation Guarantee Banner */}
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#7C3AED]/25 bg-[var(--brand-subtle)] px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5 text-xs text-[var(--foreground)]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-text)]" aria-hidden="true" />
            <div>
              <span className="font-semibold">Shop-Isolated Import:</span>{" "}
              Uploaded {entityPluralLabel} are saved strictly to{" "}
              <span className="font-semibold underline decoration-[#7C3AED]/50">
                {businessName}
              </span>{" "}
              only and never shared with other shop logins.
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownloadTemplate}
            loading={downloadingTemplate}
            leftIcon={<Download className="h-3.5 w-3.5 text-[var(--brand-text)]" />}
            className="shrink-0"
          >
            Download Sample Excel
          </Button>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#DC2626]/25 bg-[var(--danger-subtle)] p-3 text-xs text-[#DC2626]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Import Result Summary */}
        {importSummary?.success && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-[#16A34A]/25 bg-[var(--success-subtle)] p-4"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-[#16A34A]">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Import completed for {businessName}</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                <div className="text-[var(--slate-secondary)]">Created</div>
                <div className="font-mono text-base font-bold text-[#16A34A] tabular-nums">
                  {importSummary.insertedCount ?? 0}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                <div className="text-[var(--slate-secondary)]">Updated</div>
                <div className="font-mono text-base font-bold text-[var(--brand-text)] tabular-nums">
                  {importSummary.updatedCount ?? 0}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                <div className="text-[var(--slate-secondary)]">Skipped</div>
                <div className="font-mono text-base font-bold text-[#D97706] tabular-nums">
                  {importSummary.skippedCount ?? 0}
                </div>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                <div className="text-[var(--slate-secondary)]">Invalid / Failed</div>
                <div className="font-mono text-base font-bold text-[#DC2626] tabular-nums">
                  {(importSummary.failedRows?.length ?? 0) + invalidCount}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Dropzone / File Picker */}
        {!importSummary?.success && (
          <div className="space-y-4">
            <label
              htmlFor="excel-upload-input"
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={cn(
                "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors focus-within:ring-2 focus-within:ring-[#7C3AED]",
                isDragging
                  ? "border-[#7C3AED] bg-[var(--brand-subtle)]"
                  : "border-[var(--border-strong)] bg-[var(--surface-muted)]/40 hover:border-[#7C3AED]/60 hover:bg-[var(--surface-muted)]/70"
              )}
            >
              <Upload className="mb-2 h-7 w-7 text-[var(--slate-secondary)]" aria-hidden="true" />
              <span className="text-sm font-semibold text-[var(--foreground)]">
                {selectedFileName
                  ? selectedFileName
                  : "Click to choose an Excel (.xlsx) or CSV (.csv) file"}
              </span>
              <span className="mt-1 text-xs text-[var(--slate-secondary)]">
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
              <div className="flex items-center justify-center gap-2 py-4 text-xs text-[var(--slate-secondary)]">
                <Loader2 className="h-4 w-4 animate-spin text-[var(--brand-text)]" aria-hidden="true" />
                <span>Reading &amp; validating spreadsheet rows&hellip;</span>
              </div>
            )}

            {/* Duplicate Strategy */}
            {parseResult && (
              <>
                <div className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-4 py-3 text-xs sm:flex-row sm:items-center">
                  <div>
                    <span className="font-semibold text-[var(--foreground)]">
                      Parsed {parseResult.totalDataRows} rows:
                    </span>{" "}
                    <span className="font-semibold text-[#16A34A]">
                      {validCount} valid
                    </span>
                    {invalidCount > 0 && (
                      <span className="ml-2 font-semibold text-[#D97706]">
                        &bull; {invalidCount} skipped/invalid
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--foreground)]">
                      <input
                        type="radio"
                        name="duplicateMode"
                        value="skip"
                        checked={duplicateMode === "skip"}
                        onChange={() => setDuplicateMode("skip")}
                        className="accent-[#7C3AED] focus:ring-[#7C3AED]"
                      />
                      <span>Skip existing {duplicateKeyLabel}</span>
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--foreground)]">
                      <input
                        type="radio"
                        name="duplicateMode"
                        value="update"
                        checked={duplicateMode === "update"}
                        onChange={() => setDuplicateMode("update")}
                        className="accent-[#7C3AED] focus:ring-[#7C3AED]"
                      />
                      <span>Update existing</span>
                    </label>
                  </div>
                </div>

                {/* Preview Valid Rows */}
                {previewRows.length > 0 && (
                  <div className="overflow-hidden rounded-xl border border-[var(--border)]">
                    <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-muted)]/60 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--slate-secondary)]">
                      <span>Preview (First {previewRows.length} Valid Rows)</span>
                      {validCount > previewRows.length && (
                        <span>+{validCount - previewRows.length} more rows</span>
                      )}
                    </div>
                    <div className="overflow-x-auto bg-[var(--surface)]">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)]/30 text-[11px] font-semibold text-[var(--slate-secondary)]">
                            {previewColumns.map((col) => (
                              <th
                                key={col.key}
                                className={cn(
                                  "px-3 py-2",
                                  col.align === "right"
                                    ? "text-right"
                                    : col.align === "center"
                                      ? "text-center"
                                      : "text-left"
                                )}
                              >
                                {col.label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)]">
                          {previewRows.map((row, idx) => (
                            <tr key={idx} className="hover:bg-[var(--surface-hover)]">
                              {previewColumns.map((col) => (
                                <td
                                  key={col.key}
                                  className={cn(
                                    "px-3 py-2 text-[var(--foreground)]",
                                    col.align === "right"
                                      ? "text-right"
                                      : col.align === "center"
                                        ? "text-center"
                                        : "text-left"
                                  )}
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
                  <div className="rounded-xl border border-[#D97706]/25 bg-[var(--warning-subtle)] p-3 text-xs text-[#D97706]">
                    <div className="mb-1 font-semibold">
                      Rows with validation issues (will not be imported):
                    </div>
                    <ul className="max-h-28 space-y-1 overflow-y-auto text-[var(--foreground)]">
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
      </DialogContent>

      <DialogFooter>
        {importSummary?.success ? (
          <>
            <Button variant="outline" size="sm" onClick={resetState}>
              Upload Another File
            </Button>
            <Button variant="primary" size="sm" onClick={handleClose}>
              Done
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClose}
              disabled={importing}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleImport}
              loading={importing}
              disabled={parsing || validCount === 0}
              leftIcon={<Upload className="h-3.5 w-3.5" />}
            >
              Import {validCount > 0 ? `${validCount} ` : ""}
              {entityPluralLabel}
            </Button>
          </>
        )}
      </DialogFooter>
    </Dialog>
  );
}
