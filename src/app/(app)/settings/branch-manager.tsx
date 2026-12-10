"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createBranch, deleteBranch, updateBranch } from "./branch-actions";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";
import {
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import {
  AlertCircle,
  Building2,
  Edit2,
  MapPin,
  Phone,
  Plus,
  Trash2,
} from "lucide-react";

export interface BranchItem {
  id: string;
  name: string;
  is_main: boolean;
  phone: string | null;
  address: string | null;
}

interface Props {
  initialBranches: BranchItem[];
  businessName: string;
  currency: string;
}

export default function BranchManager({
  initialBranches,
  businessName,
  currency,
}: Props) {
  const router = useRouter();
  const { toast } = useToast();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<BranchItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BranchItem | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  function openCreate() {
    setEditing(null);
    setName("");
    setPhone("");
    setAddress("");
    setError("");
    setDialogOpen(true);
  }

  function openEdit(branch: BranchItem) {
    setEditing(branch);
    setName(branch.name);
    setPhone(branch.phone || "");
    setAddress(branch.address || "");
    setError("");
    setDialogOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const res = editing
      ? await updateBranch(editing.id, { name, phone, address })
      : await createBranch({ name, phone, address });

    setSaving(false);
    if (res.error) {
      setError(res.error);
      return;
    }

    toast({
      title: editing ? "Branch updated" : "Branch added",
      description: `${name.trim()} saved for ${businessName}.`,
      variant: "success",
    });
    setDialogOpen(false);
    router.refresh();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await deleteBranch(deleteTarget.id);
    setDeleting(false);

    if (res.error) {
      toast({
        title: "Unable to remove branch",
        description: res.error,
        variant: "error",
      });
    } else {
      toast({
        title: "Branch removed",
        description: `${deleteTarget.name} removed.`,
        variant: "info",
      });
      router.refresh();
    }
    setDeleteTarget(null);
  }

  return (
    <>
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[var(--brand-text)]" />
              <CardTitle className="text-base">
                Configured Branches ({initialBranches.length || 1})
              </CardTitle>
              <Badge variant="neutral">{currency}</Badge>
            </div>
            <CardDescription>
              Active store locations under {businessName}
            </CardDescription>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openCreate}
            leftIcon={<Plus className="h-3.5 w-3.5 text-[var(--brand-text)]" />}
          >
            Add Branch
          </Button>
        </CardHeader>

        <CardContent>
          {initialBranches.length === 0 ? (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/40 p-3 text-xs text-[var(--slate-secondary)]">
              Primary Store Workspace &bull; Active
            </div>
          ) : (
            <div className="space-y-2.5">
              {initialBranches.map((branch) => (
                <div
                  key={branch.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/40 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 font-semibold text-[var(--foreground)]">
                      <span className="truncate">{branch.name}</span>
                      {branch.is_main && (
                        <Badge variant="success">Main Branch</Badge>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-[var(--slate-secondary)]">
                      {branch.phone && (
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Phone className="h-3 w-3" />
                          {branch.phone}
                        </span>
                      )}
                      {branch.address && (
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{branch.address}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => openEdit(branch)}
                      leftIcon={<Edit2 className="h-3.5 w-3.5" />}
                    >
                      Edit
                    </Button>
                    {!branch.is_main && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteTarget(branch)}
                        aria-label={`Remove ${branch.name}`}
                        className="hover:bg-[var(--danger-subtle)] hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSubmit} className="flex flex-col overflow-hidden">
          <DialogHeader
            title={editing ? "Edit Branch" : "Add Store Branch"}
            description={`Location record scoped strictly to ${businessName}`}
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
            <FormField label="Branch Name" htmlFor="branch-name" required>
              <Input
                id="branch-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. City Center Outlet"
              />
            </FormField>
            <FormField label="Branch Phone" htmlFor="branch-phone">
              <Input
                id="branch-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="font-mono"
              />
            </FormField>
            <FormField label="Branch Address" htmlFor="branch-address">
              <Input
                id="branch-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, area, landmark"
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
              {editing ? "Save Branch" : "Create Branch"}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Remove secondary branch"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.name}" from ${businessName}? Branches with recorded invoices cannot be deleted.`
            : ""
        }
        confirmLabel="Remove Branch"
        variant="danger"
        loading={deleting}
      />
    </>
  );
}
