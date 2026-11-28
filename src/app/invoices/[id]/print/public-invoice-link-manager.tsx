"use client";

import { useState } from "react";
import {
  issuePublicInvoiceAccessToken,
  revokePublicInvoiceAccessToken,
} from "@/app/(app)/billing/actions";

interface Props {
  invoiceId: string;
}

export default function PublicInvoiceLinkManager({ invoiceId }: Props) {
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [isWorking, setIsWorking] = useState(false);

  async function handleIssue() {
    setIsWorking(true);
    setStatus("");
    setError("");

    try {
      const result = await issuePublicInvoiceAccessToken(invoiceId);
      if (!result.success) {
        setError(result.error);
        return;
      }

      setPublicUrl(new URL(result.urlPath, window.location.origin).toString());
      setExpiresAt(result.expiresAt);
      setStatus("New public invoice link created. Any previous link was revoked.");
    } catch {
      setError("Could not issue a public link. Please try again.");
    } finally {
      setIsWorking(false);
    }
  }

  async function handleCopy() {
    if (!publicUrl) return;

    setError("");
    try {
      await navigator.clipboard.writeText(publicUrl);
      setStatus("Public invoice link copied.");
    } catch {
      setError("Could not copy the link. Select and copy it manually.");
    }
  }

  async function handleRevoke() {
    if (
      !window.confirm(
        "Revoke the public invoice link? Anyone with the link will lose access."
      )
    ) {
      return;
    }

    setIsWorking(true);
    setStatus("");
    setError("");

    try {
      const result = await revokePublicInvoiceAccessToken(invoiceId);
      if (!result.success) {
        setError(result.error);
        return;
      }

      setPublicUrl(null);
      setExpiresAt(null);
      setStatus(
        result.revoked
          ? "Public invoice link revoked."
          : "There was no active public invoice link."
      );
    } catch {
      setError("Could not revoke the public link. Please try again.");
    } finally {
      setIsWorking(false);
    }
  }

  return (
    <section
      aria-label="Public invoice link management"
      className="print:hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Public invoice link
          </h2>
          <p className="mt-1 max-w-xl text-xs text-slate-600">
            Anyone with the link can view this invoice until it expires or is
            revoked.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleIssue}
            disabled={isWorking}
            className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isWorking ? "Working..." : "Generate / Regenerate"}
          </button>
          <button
            type="button"
            onClick={handleRevoke}
            disabled={isWorking}
            className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Revoke link
          </button>
        </div>
      </div>

      {publicUrl && (
        <div className="mt-3 space-y-1">
          <label
            htmlFor="public-invoice-url"
            className="text-xs font-semibold text-slate-700"
          >
            Customer-facing link
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id="public-invoice-url"
              type="text"
              readOnly
              value={publicUrl}
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Copy link
            </button>
          </div>
          {expiresAt && (
            <p className="text-xs text-slate-500">
              Expires {new Date(expiresAt).toLocaleString()}
            </p>
          )}
        </div>
      )}

      {status && (
        <p role="status" className="mt-3 text-xs font-medium text-emerald-700">
          {status}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-xs font-medium text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
