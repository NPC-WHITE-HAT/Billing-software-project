"use client";

import { useState } from "react";
import {
  issuePublicInvoiceAccessToken,
  revokePublicInvoiceAccessToken,
} from "@/app/(app)/billing/actions";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Copy, Link2, ShieldOff } from "lucide-react";

interface Props {
  invoiceId: string;
}

export default function PublicInvoiceLinkManager({ invoiceId }: Props) {
  const [publicUrl, setPublicUrl] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [isWorking, setIsWorking] = useState(false);
  const [confirmRevokeOpen, setConfirmRevokeOpen] = useState(false);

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
      setStatus(
        "New public invoice link created. Any previous link was revoked."
      );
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

  async function handleConfirmRevoke() {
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
      setConfirmRevokeOpen(false);
    }
  }

  return (
    <>
      <Card
        aria-label="Public invoice link management"
        className="print:hidden"
      >
        <CardContent className="p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--foreground)]">
                Public invoice link
              </h2>
              <p className="mt-1 max-w-xl text-xs text-[var(--slate-secondary)]">
                Anyone with the link can view this invoice until it expires or
                is revoked.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={handleIssue}
                loading={isWorking}
                leftIcon={<Link2 className="h-3.5 w-3.5" />}
              >
                Generate / Regenerate
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmRevokeOpen(true)}
                disabled={isWorking}
                leftIcon={<ShieldOff className="h-3.5 w-3.5 text-[#DC2626]" />}
                className="border-[#DC2626]/25 text-[#DC2626] hover:bg-[var(--danger-subtle)]"
              >
                Revoke link
              </Button>
            </div>
          </div>

          {publicUrl && (
            <div className="mt-3 space-y-1.5">
              <label
                htmlFor="public-invoice-url"
                className="text-xs font-semibold text-[var(--foreground)]"
              >
                Customer-facing link
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="public-invoice-url"
                  type="text"
                  readOnly
                  value={publicUrl}
                  className="min-w-0 flex-1 font-mono text-xs"
                />
                <Button
                  variant="outline"
                  size="md"
                  onClick={handleCopy}
                  leftIcon={<Copy className="h-3.5 w-3.5" />}
                >
                  Copy link
                </Button>
              </div>
              {expiresAt && (
                <p className="text-xs text-[var(--slate-secondary)]">
                  Expires {new Date(expiresAt).toLocaleString()}
                </p>
              )}
            </div>
          )}

          {status && (
            <p
              role="status"
              className="mt-3 text-xs font-medium text-[#16A34A]"
            >
              {status}
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="mt-3 text-xs font-medium text-[#DC2626]"
            >
              {error}
            </p>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmRevokeOpen}
        onClose={() => setConfirmRevokeOpen(false)}
        onConfirm={handleConfirmRevoke}
        title="Revoke public invoice link"
        description="Anyone with the current link will immediately lose read access to this invoice. You can generate a fresh link at any time."
        confirmLabel="Revoke Link"
        variant="danger"
        loading={isWorking}
      />
    </>
  );
}
