"use client";

import { useState } from "react";
import Link from "next/link";
import { formatCurrency } from "@/lib/utils";
import { issuePublicInvoiceAccessToken } from "./actions";
import {
  CheckCircle2,
  Printer,
  MessageSquare,
  ArrowRight,
  FileText,
  ArrowLeft,
  X,
} from "lucide-react";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  invoiceId: string;
  invoiceNumber: string;
  grandTotal: number;
  currency?: string;
  customerPhone: string;
  customerName?: string | null;
  hasWhatsappConsent?: boolean;
  hasCustomerRecord?: boolean;
  whatsappConfigured?: boolean;
  items?: Array<{ name: string; quantity?: number; lineTotal?: number }>;
}

export default function InvoiceSuccessModal({
  isOpen,
  onClose,
  invoiceId,
  invoiceNumber,
  grandTotal,
  currency = "INR",
  customerPhone,
  customerName,
  hasWhatsappConsent = false,
  hasCustomerRecord = false,
  whatsappConfigured = false,
  items,
}: Props) {
  const [whatsappStatus, setWhatsappStatus] = useState<string | null>(null);
  const [whatsappError, setWhatsappError] = useState<string | null>(null);
  const [isPreparingWhatsApp, setIsPreparingWhatsApp] = useState(false);
  const [isSendingCloudApi, setIsSendingCloudApi] = useState(false);

  if (!isOpen) return null;

  async function handleCloudApiWhatsApp() {
    if (isSendingCloudApi || isPreparingWhatsApp) return;

    setIsSendingCloudApi(true);
    setWhatsappError(null);
    setWhatsappStatus(null);

    try {
      const response = await fetch("/api/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId }),
      });

      const result = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        pendingConfig?: boolean;
        publicLinkSent?: boolean;
        message?: string;
        warning?: string;
        error?: string;
      };

      if (!response.ok || !result.success) {
        setWhatsappError(
          result.error || "Could not dispatch WhatsApp message via Cloud API."
        );
        return;
      }

      if (result.pendingConfig) {
        setWhatsappError(
          result.message ||
            "Meta WhatsApp Cloud API credentials are not yet configured on server."
        );
        return;
      }

      if (result.warning) {
        setWhatsappStatus(result.warning);
        return;
      }

      setWhatsappStatus(
        "Invoice PDF and secure view link sent via Meta WhatsApp Cloud API."
      );
    } catch {
      setWhatsappError(
        "Network error while contacting Meta WhatsApp Cloud API endpoint."
      );
    } finally {
      setIsSendingCloudApi(false);
    }
  }

  async function handleDirectWhatsApp() {
    if (isPreparingWhatsApp) return;

    const whatsappWindow = window.open("about:blank", "_blank");
    if (!whatsappWindow) {
      setWhatsappError("Allow pop-ups to open WhatsApp and share the invoice.");
      return;
    }

    whatsappWindow.opener = null;
    setIsPreparingWhatsApp(true);
    setWhatsappError(null);
    setWhatsappStatus(null);

    try {
      const linkResult = await issuePublicInvoiceAccessToken(invoiceId);
      if (!linkResult.success) {
        whatsappWindow.close();
        setWhatsappError(linkResult.error);
        return;
      }

      const cleanPhone = customerPhone.replace(/\D/g, "");
      const formattedPhone =
        cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
      const billUrl = new URL(
        linkResult.urlPath,
        window.location.origin
      ).toString();
      const productSummary =
        items && items.length > 0
          ? items
              .map((item) =>
                item.quantity && item.quantity > 1
                  ? `${item.name} x${item.quantity}`
                  : item.name
              )
              .join(", ")
          : `Invoice ${invoiceNumber}`;
      const message = encodeURIComponent(
        `Name: ${customerName || "Customer"}\nProduct: ${productSummary}\nPrice: ${formatCurrency(grandTotal, currency)}\nInvoice: ${billUrl}`
      );
      whatsappWindow.location.href = `https://wa.me/${formattedPhone}?text=${message}`;
      setWhatsappStatus("WhatsApp opened with the secure invoice link.");
    } catch {
      whatsappWindow.close();
      setWhatsappError(
        "Could not prepare a secure invoice link. No message was opened."
      );
    } finally {
      setIsPreparingWhatsApp(false);
    }
  }

  function handlePrint() {
    const printWindow = window.open(`/invoices/${invoiceId}/print`, "_blank");
    if (printWindow) {
      printWindow.focus();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] text-center text-[var(--foreground)] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[var(--slate-secondary)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to POS</span>
          </button>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-[var(--brand-text)]">
              {invoiceNumber}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-lg p-1 text-[var(--slate-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-6">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--success-subtle)] text-[#16A34A]">
            <CheckCircle2 className="h-6 w-6" />
          </div>

          <h2 className="text-lg font-semibold text-[var(--foreground)]">
            Invoice Generated
          </h2>

          <div className="my-5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
            <div className="text-xs text-[var(--slate-secondary)]">
              Total Billed &amp; Paid
            </div>
            <div className="mt-1 font-mono text-3xl font-bold text-[var(--foreground)] tabular-nums">
              {formatCurrency(grandTotal, currency)}
            </div>
            <div className="mt-2 text-xs text-[var(--slate-secondary)]">
              Customer:{" "}
              <span className="font-medium text-[var(--foreground)]">
                {customerName || "Customer"}
              </span>{" "}
              <span className="font-mono font-semibold text-[#16A34A]">
                ({customerPhone})
              </span>
            </div>
          </div>

          {whatsappStatus && (
            <div
              role="status"
              className="mb-3 rounded-lg border border-[#16A34A]/25 bg-[var(--success-subtle)] p-2.5 text-xs font-medium text-[#16A34A]"
            >
              {whatsappStatus}
            </div>
          )}
          {whatsappError && (
            <div
              role="alert"
              className="mb-3 rounded-lg border border-[#DC2626]/25 bg-[var(--danger-subtle)] p-2.5 text-xs font-medium text-[#DC2626]"
            >
              {whatsappError}
            </div>
          )}

          <div className="space-y-2.5">
            {whatsappConfigured ? (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={handleCloudApiWhatsApp}
                  disabled={
                    isSendingCloudApi ||
                    isPreparingWhatsApp ||
                    (hasCustomerRecord && !hasWhatsappConsent)
                  }
                  aria-busy={isSendingCloudApi}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#15803D] px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  <FileText className="h-4 w-4" />
                  <span>
                    {isSendingCloudApi
                      ? "Sending PDF via Cloud API..."
                      : `Auto-Send PDF (Cloud API) to ${customerPhone}`}
                  </span>
                </button>
                {hasCustomerRecord && !hasWhatsappConsent && (
                  <p className="text-[11px] text-[#D97706]">
                    Customer has not opted into WhatsApp consent — update consent
                    in Customers or use manual WhatsApp below.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-[var(--slate-secondary)]">
                Auto-PDF dispatch disabled:{" "}
                <Link
                  href="/settings"
                  className="font-medium text-[var(--brand-text)] hover:underline"
                >
                  configure Meta Cloud API env vars
                </Link>
              </p>
            )}

            <button
              type="button"
              onClick={handleDirectWhatsApp}
              disabled={isPreparingWhatsApp || isSendingCloudApi}
              aria-busy={isPreparingWhatsApp}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#16A34A] px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#15803D] disabled:opacity-50 cursor-pointer"
            >
              <MessageSquare className="h-4 w-4" />
              <span>
                {isPreparingWhatsApp
                  ? "Preparing secure link..."
                  : `Send Bill to WhatsApp (${customerPhone})`}
              </span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#6D28D9] cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Print / Save Invoice (PDF)</span>
            </button>

            <Link
              href={`/invoices/${invoiceId}/print`}
              target="_blank"
              className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Open Dedicated Bill View</span>
            </Link>

            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[var(--surface-muted)] px-4 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--border)] cursor-pointer"
            >
              <span>Next Customer / New Bill</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
