"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import CustomerDialog, { CustomerItem } from "./customer-dialog";
import CustomerHistoryModal from "./customer-history-modal";
import { bulkImportCustomers } from "./actions";
import ExcelImportModal from "@/components/import/excel-import-modal";
import { parseCustomerSpreadsheet } from "@/lib/import/spreadsheet";
import type { BulkCustomerInput } from "@/lib/import/schemas";
import {
  Plus,
  Edit,
  History,
  Users,
  CheckCircle2,
  XCircle,
  Phone,
  Mail,
  MapPin,
  FileSpreadsheet,
  ReceiptText,
} from "lucide-react";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import {
  Pagination,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface Props {
  initialCustomers: CustomerItem[];
  businessName: string;
  currency?: string;
  timezone?: string;
  initialSearch?: string;
}

const PAGE_SIZE = 20;

export default function CustomerTable({
  initialCustomers,
  businessName,
  currency,
  timezone,
  initialSearch = "",
}: Props) {
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [consentFilter, setConsentFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [customerToEdit, setCustomerToEdit] = useState<CustomerItem | null>(
    null
  );

  const [historyCustomer, setHistoryCustomer] = useState<CustomerItem | null>(
    null
  );
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const filteredCustomers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return initialCustomers.filter((c) => {
      const matchSearch =
        !q || c.name.toLowerCase().includes(q) || c.phone.includes(searchTerm);

      const matchConsent =
        consentFilter === "all" ||
        (consentFilter === "consented" && c.whatsapp_consent) ||
        (consentFilter === "no-consent" && !c.whatsapp_consent);

      return matchSearch && matchConsent;
    });
  }, [initialCustomers, searchTerm, consentFilter]);

  const paginatedCustomers = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredCustomers.slice(start, start + PAGE_SIZE);
  }, [filteredCustomers, page]);

  function handleOpenCreate() {
    setCustomerToEdit(null);
    setIsDialogOpen(true);
  }

  function handleOpenEdit(cust: CustomerItem) {
    setCustomerToEdit(cust);
    setIsDialogOpen(true);
  }

  function handleOpenHistory(cust: CustomerItem) {
    setHistoryCustomer(cust);
    setIsHistoryOpen(true);
  }

  return (
    <div className="min-w-0 space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          <SearchInput
            id="customers-search"
            aria-label="Search customers by name or phone"
            value={searchTerm}
            onChange={(val) => {
              setSearchTerm(val);
              setPage(1);
            }}
            placeholder="Search by customer name or phone..."
            className="w-full sm:max-w-xs"
          />

          <div className="w-full sm:w-44">
            <Select
              id="customers-consent-filter"
              aria-label="Filter customers by WhatsApp consent"
              value={consentFilter}
              onChange={(e) => {
                setConsentFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Customers</option>
              <option value="consented">WhatsApp Opt-in</option>
              <option value="no-consent">No Consent</option>
            </Select>
          </div>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => setIsImportOpen(true)}
            leftIcon={<FileSpreadsheet className="h-4 w-4 text-[#16A34A]" />}
          >
            Import Excel
          </Button>
          <Button
            variant="primary"
            onClick={handleOpenCreate}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Add Customer
          </Button>
        </div>
      </div>

      {/* Table */}
      {filteredCustomers.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No customers found"
          description={
            searchTerm
              ? "No customers match your search criteria."
              : "Register regular customers to track purchase history and receipts."
          }
          action={
            !searchTerm && (
              <Button
                variant="primary"
                size="sm"
                onClick={handleOpenCreate}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Add First Customer
              </Button>
            )
          }
        />
      ) : (
        <TableContainer>
          <Table className="min-w-[680px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Customer Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Email & Location</TableHead>
                <TableHead className="text-center">WhatsApp Consent</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedCustomers.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium text-[var(--foreground)]">
                    {c.name}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-[var(--brand-text)]">
                    <div className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-[var(--slate-secondary)]" />
                      <span>{c.phone}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-[var(--slate-secondary)]">
                    {c.email && (
                      <div className="flex items-center gap-1 text-[var(--foreground)]">
                        <Mail className="h-3 w-3 text-[var(--slate-secondary)]" />
                        <span>{c.email}</span>
                      </div>
                    )}
                    {c.address ? (
                      <div className="flex max-w-[220px] items-center gap-1 truncate">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">{c.address}</span>
                      </div>
                    ) : (
                      !c.email && <span>-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    {c.whatsapp_consent ? (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3 w-3" /> Consented
                      </Badge>
                    ) : (
                      <Badge variant="neutral">
                        <XCircle className="h-3 w-3" /> Opted Out
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        href={`/billing?customerId=${encodeURIComponent(c.id)}`}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
                        title={`Bill ${c.name} in POS`}
                      >
                        <ReceiptText className="h-3.5 w-3.5 text-[var(--brand-text)]" />
                        <span>Bill</span>
                      </Link>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleOpenHistory(c)}
                        leftIcon={<History className="h-3.5 w-3.5 text-[var(--brand-text)]" />}
                      >
                        History
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleOpenEdit(c)}
                        title="Edit Customer"
                        aria-label={`Edit ${c.name}`}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={filteredCustomers.length}
            onPageChange={setPage}
          />
        </TableContainer>
      )}

      <CustomerDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        customerToEdit={customerToEdit}
      />

      <CustomerHistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        customer={historyCustomer}
        currency={currency}
        timezone={timezone}
      />

      <ExcelImportModal<BulkCustomerInput>
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        businessName={businessName}
        title="Bulk Import Customers (Excel / CSV)"
        subtitle="Upload existing customers with mobile numbers and WhatsApp consent status"
        entityPluralLabel="customers"
        duplicateKeyLabel="phone numbers"
        templateFileName="qelanto-customers-template.xlsx"
        templateSheetName="Customers"
        templateHeaders={[
          "Customer Name",
          "Phone",
          "Email",
          "Address",
          "WhatsApp Consent",
        ]}
        sampleRows={[
          [
            "Ananya Sharma",
            "9876543210",
            "ananya@example.com",
            "T. Nagar, Chennai",
            "Yes",
          ],
          ["Vikram Mehta", "9123456789", "", "Anna Nagar, Chennai", "Yes"],
        ]}
        previewColumns={[
          {
            key: "name",
            label: "Customer Name",
            render: (r) => <span className="font-medium">{r.name}</span>,
          },
          {
            key: "phone",
            label: "Phone",
            render: (r) => (
              <span className="font-mono text-[var(--brand-text)]">{r.phone}</span>
            ),
          },
          { key: "email", label: "Email", render: (r) => r.email || "-" },
          { key: "address", label: "Address", render: (r) => r.address || "-" },
          {
            key: "consent",
            label: "WhatsApp",
            align: "center",
            render: (r) => (
              <Badge variant={r.whatsappConsent ? "success" : "neutral"}>
                {r.whatsappConsent ? "Consented" : "Opted Out"}
              </Badge>
            ),
          },
        ]}
        parseFile={parseCustomerSpreadsheet}
        onConfirmImport={bulkImportCustomers}
      />
    </div>
  );
}
