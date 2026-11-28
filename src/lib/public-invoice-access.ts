import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { getCurrentBusinessContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const INVOICE_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PUBLIC_INVOICE_LINK_LIFETIME_MS =
  180 * 24 * 60 * 60 * 1000 - 60 * 1000;

function logIssueFailure(errorCode?: string) {
  console.error("[public-invoice-link] issue failed", {
    code: errorCode ?? "unexpected_error",
  });
}

export async function issuePublicInvoiceAccessTokenForCurrentUser(
  invoiceId: string
) {
  if (!INVOICE_ID_PATTERN.test(invoiceId)) {
    return { success: false as const, error: "Invalid invoice." };
  }

  const context = await getCurrentBusinessContext();
  if (!context) {
    return { success: false as const, error: "Unauthorized." };
  }
  if (
    context.membership.role !== "owner" &&
    context.membership.role !== "admin"
  ) {
    return {
      success: false as const,
      error: "Only business owners and admins can manage public invoice links.",
    };
  }

  try {
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(
      Date.now() + PUBLIC_INVOICE_LINK_LIFETIME_MS
    ).toISOString();
    const supabase = await createClient();

    const { data, error } = await supabase.rpc(
      "issue_public_invoice_access_token",
      {
        p_invoice_id: invoiceId,
        p_token_hash: tokenHash,
        p_expires_at: expiresAt,
      }
    );

    if (error || typeof data !== "string") {
      logIssueFailure(error?.code);
      return {
        success: false as const,
        error: "Could not issue a public link. Verify invoice status and access, then try again.",
      };
    }

    return {
      success: true as const,
      urlPath: `/i/${token}`,
      expiresAt: data,
    };
  } catch (error: unknown) {
    logIssueFailure(error instanceof Error ? error.name : undefined);
    return {
      success: false as const,
      error: "Could not issue a public link. Please try again.",
    };
  }
}
