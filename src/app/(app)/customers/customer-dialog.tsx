"use client";

import { useState, type FormEvent } from "react";
import { createCustomer, updateCustomer, CustomerFormData } from "./actions";
import { AlertCircle, MessageSquare } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export interface CustomerItem {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  address: string | null;
  whatsapp_consent: boolean;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  customerToEdit?: CustomerItem | null;
  onCreated?: (customer: CustomerItem) => void;
}

function CustomerFormInner({
  customerToEdit,
  onClose,
  onCreated,
}: {
  customerToEdit?: CustomerItem | null;
  onClose: () => void;
  onCreated?: (customer: CustomerItem) => void;
}) {
  const isEditing = Boolean(customerToEdit);
  const { toast } = useToast();

  const [name, setName] = useState(customerToEdit?.name || "");
  const [phone, setPhone] = useState(customerToEdit?.phone || "");
  const [email, setEmail] = useState(customerToEdit?.email || "");
  const [address, setAddress] = useState(customerToEdit?.address || "");
  const [whatsappConsent, setWhatsappConsent] = useState(
    customerToEdit ? Boolean(customerToEdit.whatsapp_consent) : true
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const payload: CustomerFormData = {
        name,
        phone,
        email: email || undefined,
        address: address || undefined,
        whatsappConsent,
      };

      if (isEditing && customerToEdit) {
        const res = await updateCustomer(customerToEdit.id, payload);
        if (res.error) {
          setError(res.error);
          setLoading(false);
          return;
        }
        toast({
          title: "Customer updated",
          description: `${name} saved.`,
          variant: "success",
        });
      } else {
        const res = await createCustomer(payload);
        if (res.error) {
          setError(res.error);
          setLoading(false);
          return;
        }
        if (res.customer) {
          onCreated?.(res.customer);
        }
        toast({
          title: "Customer registered",
          description: `${name} added to directory.`,
          variant: "success",
        });
      }

      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error saving customer.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden">
      <DialogHeader
        title={isEditing ? "Edit Customer" : "Add Customer"}
        description="Save contact details for faster billing and digital receipts"
        onClose={onClose}
      />

      <DialogContent className="space-y-4">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-[#DC2626]/25 bg-[var(--danger-subtle)] p-3 text-xs text-[#DC2626]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <FormField label="Customer Name" htmlFor="customer-name" required>
          <Input
            id="customer-name"
            name="name"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Ananya Sharma"
          />
        </FormField>

        <FormField
          label="Phone Number (WhatsApp)"
          htmlFor="customer-phone"
          required
        >
          <Input
            id="customer-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="9876543210"
            className="font-mono"
          />
        </FormField>

        <FormField label="Email (Optional)" htmlFor="customer-email">
          <Input
            id="customer-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ananya@example.com"
          />
        </FormField>

        <FormField label="Address / Area (Optional)" htmlFor="customer-address">
          <Input
            id="customer-address"
            name="address"
            autoComplete="street-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street, Area, City"
          />
        </FormField>

        <label
          htmlFor="customer-whatsapp-consent"
          className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3"
        >
          <div className="flex items-center gap-2.5">
            <MessageSquare className="h-4 w-4 text-[#16A34A] shrink-0" />
            <div>
              <div className="text-xs font-semibold text-[var(--foreground)]">
                WhatsApp Invoice Consent
              </div>
              <div className="text-[11px] text-[var(--slate-secondary)]">
                Allow sending PDF bills via WhatsApp
              </div>
            </div>
          </div>
          <input
            id="customer-whatsapp-consent"
            name="whatsappConsent"
            type="checkbox"
            checked={whatsappConsent}
            onChange={(e) => setWhatsappConsent(e.target.checked)}
            className="h-4 w-4 rounded accent-[#7C3AED] cursor-pointer"
          />
        </label>
      </DialogContent>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={loading}>
          {isEditing ? "Save Changes" : "Add Customer"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function CustomerDialog({
  isOpen,
  onClose,
  customerToEdit,
  onCreated,
}: Props) {
  return (
    <Dialog open={isOpen} onClose={onClose} maxWidthClass="max-w-md">
      <CustomerFormInner
        key={customerToEdit?.id || "new-customer"}
        customerToEdit={customerToEdit}
        onClose={onClose}
        onCreated={onCreated}
      />
    </Dialog>
  );
}
