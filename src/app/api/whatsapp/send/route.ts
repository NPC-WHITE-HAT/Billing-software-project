import { NextRequest, NextResponse } from "next/server";
import { getCurrentBusinessContext } from "@/lib/auth";
import { issuePublicInvoiceAccessTokenForCurrentUser } from "@/lib/public-invoice-access";
import { createClient } from "@/lib/supabase/server";
import {
  isWhatsAppConfigured,
  getWhatsAppConfig,
  uploadDocumentToMetaMedia,
  sendUtilityInvoiceTemplate,
  sendPublicInvoiceLinkMessage,
} from "@/lib/whatsapp/client";
import { generateInvoicePdfBuffer } from "@/lib/whatsapp/pdf-generator";

function getPublicOrigin(request: NextRequest): string | null {
  const candidates = [
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
    process.env.NODE_ENV === "development"
      ? request.nextUrl.origin
      : undefined,
  ];

  for (const candidate of candidates) {
    if (!candidate) continue;

    try {
      const url = new URL(
        candidate.includes("://") ? candidate : `https://${candidate}`
      );
      if (
        (url.protocol === "https:" ||
          (process.env.NODE_ENV === "development" &&
            url.protocol === "http:")) &&
        !url.username &&
        !url.password
      ) {
        return url.origin;
      }
    } catch {
      continue;
    }
  }

  return null;
}

export async function POST(request: NextRequest) {
  const context = await getCurrentBusinessContext();
  if (!context) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (
    context.membership.role !== "owner" &&
    context.membership.role !== "admin"
  ) {
    return NextResponse.json(
      { error: "Only business owners and admins can share public invoice links." },
      { status: 403 }
    );
  }

  const body = await request.json();
  const { invoiceId } = body;

  if (!invoiceId) {
    return NextResponse.json({ error: "Missing invoiceId" }, { status: 400 });
  }

  const supabase = await createClient();
  const businessId = context.business.id;

  // 1. Fetch invoice, items, payments, and customer explicitly
  const [invoiceResult, itemsResult, paymentsResult] = await Promise.all([
    supabase
      .from("invoices")
      .select("*")
      .eq("id", invoiceId)
      .eq("business_id", businessId)
      .single(),
    supabase
      .from("invoice_items")
      .select("*")
      .eq("invoice_id", invoiceId),
    supabase
      .from("payments")
      .select("*")
      .eq("invoice_id", invoiceId),
  ]);

  const { data: rawInvoice, error: invError } = invoiceResult;
  if (invError || !rawInvoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  // Fetch optional customer
  let customer = null;
  if (rawInvoice.customer_id) {
    const { data: custData } = await supabase
      .from("customers")
      .select("*")
      .eq("id", rawInvoice.customer_id)
      .maybeSingle();
    customer = custData;
  }

  const invoice = {
    ...rawInvoice,
    items: itemsResult.data || [],
    payments: paymentsResult.data || [],
    customer,
  };

  // 2. Check recipient phone
  const recipientPhone =
    customer?.phone || invoice.customer_phone_snapshot;

  if (!recipientPhone) {
    return NextResponse.json(
      { error: "No contact phone number attached to this invoice." },
      { status: 400 }
    );
  }

  // Consent check: if customer record exists, check consent
  if (customer && !customer.whatsapp_consent) {
    return NextResponse.json(
      {
        error:
          "Customer has not provided WhatsApp messaging consent. Cannot deliver electronic bill.",
      },
      { status: 403 }
    );
  }

  const config = getWhatsAppConfig();
  const configured = isWhatsAppConfigured();

  // 3. Insert initial log record in whatsapp_message_logs (status: queued)
  const { data: logEntry, error: logError } = await supabase
    .from("whatsapp_message_logs")
    .insert({
      business_id: businessId,
      invoice_id: invoice.id,
      customer_id: customer?.id || null,
      recipient_phone: recipientPhone,
      template_name: config.templateName,
      status: "queued",
      retry_count: 0,
      last_attempt_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (logError) {
    console.warn("Could not insert whatsapp_message_log:", logError);
  }

  const logId = logEntry?.id;

  // If Meta API credentials are not yet configured on this server
  if (!configured) {
    const pendingMsg =
      "Meta WhatsApp Cloud API credentials are not yet configured on server. Message record created in queue.";

    if (logId) {
      await supabase
        .from("whatsapp_message_logs")
        .update({
          error_message: pendingMsg,
          updated_at: new Date().toISOString(),
        })
        .eq("id", logId);
    }

    return NextResponse.json({
      success: true,
      pendingConfig: true,
      message: pendingMsg,
      logId,
    });
  }

  const publicOrigin = getPublicOrigin(request);
  if (!publicOrigin) {
    if (logId) {
      await supabase
        .from("whatsapp_message_logs")
        .update({
          status: "failed",
          error_message:
            "Secure public invoice links are not configured; no message was sent.",
          updated_at: new Date().toISOString(),
        })
        .eq("id", logId);
    }

    return NextResponse.json(
      {
        error:
          "Secure public invoice links are not configured. No message was sent.",
      },
      { status: 503 }
    );
  }

  // 4. Generate PDF buffer server-side
  const pdfBuffer = generateInvoicePdfBuffer({
    businessName: context.business.name,
    businessCategory: context.business.category,
    businessAddress: context.business.address,
    businessPhone: context.business.phone,
    gstin: context.business.gstin,
    invoiceNumber: invoice.invoice_number,
    createdAt: invoice.created_at,
    customerName: invoice.customer_name_snapshot,
    customerPhone: recipientPhone,
    subtotal: Number(invoice.subtotal),
    discountAmount: Number(invoice.discount_amount),
    taxAmount: Number(invoice.tax_amount),
    taxRate: Number(invoice.tax_rate),
    grandTotal: Number(invoice.grand_total),
    paymentMethod: invoice.payments?.[0]?.payment_method || "cash",
    paymentStatus: invoice.payment_status,
    items: (invoice.items || []).map((it: { product_name_snapshot: string; sku_snapshot: string; quantity: number; unit_price: number; total_price: number }) => ({
      productName: it.product_name_snapshot,
      sku: it.sku_snapshot,
      quantity: it.quantity,
      unitPrice: Number(it.unit_price),
      totalPrice: Number(it.total_price),
    })),
  });

  // 5. Upload PDF directly to Meta Media API
  const filename = `Invoice_${invoice.invoice_number}.pdf`;
  const uploadResult = await uploadDocumentToMetaMedia(pdfBuffer, filename);

  if (uploadResult.error || !uploadResult.mediaId) {
    if (logId) {
      await supabase
        .from("whatsapp_message_logs")
        .update({
          status: "failed",
          error_message: uploadResult.error,
          updated_at: new Date().toISOString(),
        })
        .eq("id", logId);
    }

    return NextResponse.json(
      { error: `Media upload failed: ${uploadResult.error}` },
      { status: 502 }
    );
  }

  const linkResult = await issuePublicInvoiceAccessTokenForCurrentUser(
    invoice.id
  );
  if (!linkResult.success) {
    if (logId) {
      await supabase
        .from("whatsapp_message_logs")
        .update({
          status: "failed",
          error_message:
            "Secure invoice link could not be issued; no message was sent.",
          updated_at: new Date().toISOString(),
        })
        .eq("id", logId);
    }

    return NextResponse.json(
      {
        error:
          "Could not prepare a secure invoice link. No WhatsApp message was sent.",
      },
      { status: 409 }
    );
  }

  const publicInvoiceUrl = new URL(
    linkResult.urlPath,
    publicOrigin
  ).toString();

  // 6. Send utility template document message
  const sendResult = await sendUtilityInvoiceTemplate({
    recipientPhone,
    mediaId: uploadResult.mediaId,
    documentFilename: filename,
    customerName: invoice.customer_name_snapshot,
    invoiceNumber: invoice.invoice_number,
    grandTotal: `INR ${Number(invoice.grand_total).toFixed(2)}`,
  });

  if (!sendResult.success) {
    if (logId) {
      await supabase
        .from("whatsapp_message_logs")
        .update({
          status: "failed",
          error_message: sendResult.error,
          retry_count: 1,
          updated_at: new Date().toISOString(),
        })
        .eq("id", logId);
    }

    return NextResponse.json(
      { error: sendResult.error || "Failed to dispatch WhatsApp message" },
      { status: 502 }
    );
  }

  const linkSendResult = await sendPublicInvoiceLinkMessage({
    recipientPhone,
    customerName: invoice.customer_name_snapshot,
    invoiceNumber: invoice.invoice_number,
    invoiceUrl: publicInvoiceUrl,
  });

  if (!linkSendResult.success) {
    if (logId) {
      await supabase
        .from("whatsapp_message_logs")
        .update({
          status: "sent",
          error_message:
            "Invoice PDF was sent, but the public invoice link message could not be delivered.",
          updated_at: new Date().toISOString(),
        })
        .eq("id", logId);
    }

    return NextResponse.json({
      success: true,
      messageId: sendResult.messageId,
      status: "sent",
      publicLinkSent: false,
      warning: "Invoice PDF sent, but the public link message was not delivered.",
    });
  }

  // 7. Update log status to 'sent'
  if (logId) {
    await supabase
      .from("whatsapp_message_logs")
      .update({
        status: "sent",
        meta_message_id: sendResult.messageId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", logId);
  }

  return NextResponse.json({
    success: true,
    messageId: sendResult.messageId,
    status: "sent",
    publicLinkSent: true,
  });
}

