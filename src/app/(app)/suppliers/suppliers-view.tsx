"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Truck,
  Edit2,
  Phone,
  Mail,
  MapPin,
  AlertCircle,
  ShoppingBag,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { createSupplier, updateSupplier } from "./actions";
import { StatCard } from "@/components/ui/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/select";
import { FormField, Input, Textarea } from "@/components/ui/input";
import { EmptyState, PageHeader } from "@/components/ui/states";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from "@/components/ui/dialog";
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
import { useToast } from "@/components/ui/toast";

export interface SupplierRow {
  id: string;
  name: string;
  contact_person: string | null;
  phone: string;
  email: string | null;
  address: string | null;
  gstin: string | null;
  status: "active" | "inactive";
  notes: string | null;
  purchase_count: number;
  total_purchased: number;
  outstanding_balance: number;
}

interface Props {
  initialSuppliers: SupplierRow[];
  currency: string;
  migrationPending?: boolean;
  initialSearch?: string;
  initialAction?: string;
}

const PAGE_SIZE = 20;

export default function SuppliersView({
  initialSuppliers,
  currency,
  migrationPending,
  initialSearch = "",
  initialAction,
}: Props) {
  const router = useRouter();
  const { toast } = useToast();

  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [page, setPage] = useState(1);

  const [dialogOpen, setDialogOpen] = useState(
    () => initialAction === "new" && !migrationPending
  );
  const [editing, setEditing] = useState<SupplierRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [gstin, setGstin] = useState("");
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [notes, setNotes] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialSuppliers.filter((s) => {
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        (s.contact_person || "").toLowerCase().includes(q) ||
        (s.gstin || "").toLowerCase().includes(q)
      );
    });
  }, [initialSuppliers, search, statusFilter]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const totalPayable = useMemo(
    () => initialSuppliers.reduce((sum, s) => sum + s.outstanding_balance, 0),
    [initialSuppliers]
  );

  function openNew() {
    setEditing(null);
    setName("");
    setContactPerson("");
    setPhone("");
    setEmail("");
    setAddress("");
    setGstin("");
    setStatus("active");
    setNotes("");
    setError("");
    setDialogOpen(true);
  }

  function openEdit(row: SupplierRow) {
    setEditing(row);
    setName(row.name);
    setContactPerson(row.contact_person || "");
    setPhone(row.phone);
    setEmail(row.email || "");
    setAddress(row.address || "");
    setGstin(row.gstin || "");
    setStatus(row.status);
    setNotes(row.notes || "");
    setError("");
    setDialogOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const payload = {
      name,
      contactPerson,
      phone,
      email,
      address,
      gstin,
      status,
      notes,
    };
    const res = editing
      ? await updateSupplier(editing.id, payload)
      : await createSupplier(payload);

    setSaving(false);
    if (res.error) {
      setError(res.error);
      return;
    }

    toast({
      title: editing ? "Supplier updated" : "Supplier added",
      description: `${name} saved.`,
      variant: "success",
    });
    setDialogOpen(false);
    router.refresh();
  }

  return (
    <div className="min-w-0 space-y-6">
      {migrationPending && (
        <div
          role="alert"
          className="rounded-xl border border-[#D97706]/30 bg-[var(--warning-subtle)] p-4 text-sm text-[#D97706]"
        >
          Suppliers database migration (
          <code className="font-mono">
            20261203162000_suppliers_purchases_expenses.sql
          </code>
          ) is pending application.
        </div>
      )}

      <PageHeader
        title="Suppliers"
        description="Manage vendors, contact details, purchase volume, and payable balances"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/purchases"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-[var(--brand-text)]" />
              Purchases
            </Link>
            <Button
              variant="primary"
              onClick={openNew}
              disabled={migrationPending}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Add Supplier
            </Button>
          </div>
        }
      />

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Suppliers"
          value={initialSuppliers.length}
          tone="neutral"
          icon={<Truck className="h-4 w-4" />}
        />
        <StatCard
          label="Active Vendors"
          value={initialSuppliers.filter((s) => s.status === "active").length}
          tone="success"
        />
        <StatCard
          label="Outstanding Payables"
          value={formatCurrency(totalPayable, currency)}
          tone="warning"
          valueClassName="text-[#D97706]"
          actionLabel="Purchases"
          actionHref="/purchases"
        />
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search by supplier name, phone, contact, or GSTIN..."
          className="w-full sm:max-w-sm"
        />
        <div className="w-full sm:w-44">
          <Select
            aria-label="Filter supplier status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(
                e.target.value as "all" | "active" | "inactive"
              );
              setPage(1);
            }}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </div>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Truck className="h-5 w-5" />}
          title="No suppliers found"
          description="Add a supplier to start recording purchase orders."
          action={
            !search && (
              <Button
                variant="primary"
                size="sm"
                onClick={openNew}
                disabled={migrationPending}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Add Supplier
              </Button>
            )
          }
        />
      ) : (
        <TableContainer>
          <Table className="min-w-[700px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Supplier</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Purchases</TableHead>
                <TableHead>Payable</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <div className="font-medium text-[var(--foreground)]">
                      {s.name}
                    </div>
                    {s.contact_person && (
                      <div className="text-xs text-[var(--slate-secondary)]">
                        Attn: {s.contact_person}
                      </div>
                    )}
                    {s.address && (
                      <div className="mt-0.5 flex items-center gap-1 text-xs text-[var(--slate-secondary)]">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="max-w-[220px] truncate">
                          {s.address}
                        </span>
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5 font-mono text-xs text-[var(--foreground)]">
                      <Phone className="h-3.5 w-3.5 text-[var(--slate-secondary)]" />
                      <span>{s.phone}</span>
                    </div>
                    {s.email && (
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--slate-secondary)]">
                        <Mail className="h-3 w-3" />
                        <span>{s.email}</span>
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    <div className="font-mono font-medium text-[var(--foreground)]">
                      {formatCurrency(s.total_purchased, currency)}
                    </div>
                    <Link
                      href={`/purchases?q=${encodeURIComponent(s.name)}`}
                      className="text-xs text-[var(--brand-text)] hover:underline"
                    >
                      {s.purchase_count} orders
                    </Link>
                  </TableCell>
                  <TableCell className="font-mono font-semibold tabular-nums">
                    <span
                      className={
                        s.outstanding_balance > 0
                          ? "text-[#D97706]"
                          : "text-[#16A34A]"
                      }
                    >
                      {formatCurrency(s.outstanding_balance, currency)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={s.status === "active" ? "success" : "neutral"}
                      className="capitalize"
                    >
                      {s.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      {s.status === "active" && !migrationPending && (
                        <Link
                          href={`/purchases?action=new&supplierId=${encodeURIComponent(s.id)}`}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
                          title={`Create purchase order for ${s.name}`}
                        >
                          <ShoppingBag className="h-3.5 w-3.5 text-[#16A34A]" />
                          New PO
                        </Link>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(s)}
                        leftIcon={<Edit2 className="h-3.5 w-3.5" />}
                      >
                        Edit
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
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </TableContainer>
      )}

      {/* Modal */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden">
          <DialogHeader
            title={editing ? "Edit Supplier" : "Add Supplier"}
            onClose={() => setDialogOpen(false)}
          />
          <DialogContent className="space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#DC2626]/25 bg-[var(--danger-subtle)] p-3 text-xs text-[#DC2626]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Supplier Name" required>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </FormField>
              <FormField label="Phone" required>
                <Input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="font-mono"
                />
              </FormField>
              <FormField label="Contact Person">
                <Input
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                />
              </FormField>
              <FormField label="Email">
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </FormField>
              <FormField label="GSTIN">
                <Input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  className="font-mono uppercase"
                />
              </FormField>
              <FormField label="Status">
                <Select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as "active" | "inactive")
                  }
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </Select>
              </FormField>
            </div>
            <FormField label="Address">
              <Input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </FormField>
            <FormField label="Notes">
              <Textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </FormField>
          </DialogContent>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Save Changes" : "Create Supplier"}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
