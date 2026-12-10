"use client";

import { useState, type FormEvent } from "react";
import {
  createCategory,
  updateCategory,
  deleteCategory,
  getBusinessCategories,
  restoreIndustryDefaultCategories,
  type CategoryRecord,
} from "./category-actions";
import {
  resolveBusinessCategory,
  type BusinessCategorySlug,
} from "@/lib/categories/registry";
import { CategoryIcon } from "@/components/categories/category-icon";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import {
  AlertCircle,
  Edit,
  FolderPlus,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
} from "lucide-react";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  businessName: string;
  categorySlug?: BusinessCategorySlug;
  categories: CategoryRecord[];
  canManageCategories: boolean;
  onCategoriesUpdated: (nextCategories: CategoryRecord[]) => void;
}

export default function CategoryManagerDialog({
  isOpen,
  onClose,
  businessName,
  categorySlug,
  categories,
  canManageCategories,
  onCategoriesUpdated,
}: Props) {
  const { toast } = useToast();
  const industry = resolveBusinessCategory({ categorySlug });

  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState<string>("");
  const [deleting, setDeleting] = useState(false);

  const [refreshing, setRefreshing] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState("");

  async function refreshFromServer() {
    setRefreshing(true);
    try {
      const res = await getBusinessCategories();
      if (res.error) {
        setError(res.error);
      } else if (res.categories) {
        onCategoriesUpdated(res.categories);
      }
    } catch {
      setError("Could not refresh categories.");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!canManageCategories) return;
    const trimmed = newName.trim();
    if (trimmed.length < 2) {
      setError("Category name must be at least 2 characters.");
      return;
    }

    setError("");
    setCreating(true);
    try {
      const res = await createCategory(trimmed, newDesc.trim() || undefined);
      if (res.error) {
        setError(res.error);
        return;
      }
      setNewName("");
      setNewDesc("");
      await refreshFromServer();
      toast({
        title: "Category created",
        description: `"${trimmed}" added to ${businessName}.`,
        variant: "success",
      });
    } catch {
      setError("Failed to create category.");
    } finally {
      setCreating(false);
    }
  }

  function startEdit(cat: CategoryRecord) {
    setError("");
    setDeleteTargetId(null);
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditDesc(cat.description || "");
  }

  async function handleSaveEdit(catId: string) {
    if (!canManageCategories) return;
    const trimmed = editName.trim();
    if (trimmed.length < 2) {
      setError("Category name must be at least 2 characters.");
      return;
    }

    setError("");
    setSavingEdit(true);
    try {
      const res = await updateCategory(
        catId,
        trimmed,
        editDesc.trim() || undefined
      );
      if (res.error) {
        setError(res.error);
        return;
      }
      setEditingId(null);
      await refreshFromServer();
      toast({
        title: "Category updated",
        description: `Saved changes to "${trimmed}".`,
        variant: "success",
      });
    } catch {
      setError("Failed to update category.");
    } finally {
      setSavingEdit(false);
    }
  }

  function startDelete(cat: CategoryRecord) {
    setError("");
    setEditingId(null);
    setDeleteTargetId(cat.id);
    const alternatives = categories.filter((c) => c.id !== cat.id);
    setReassignTargetId(alternatives[0]?.id || "");
  }

  async function handleConfirmDelete(cat: CategoryRecord) {
    if (!canManageCategories) return;

    if (cat.product_count > 0 && !reassignTargetId) {
      setError(
        `Cannot delete "${cat.name}" while ${cat.product_count} product(s) are assigned. Create or select another category to reassign them first.`
      );
      return;
    }

    setError("");
    setDeleting(true);
    try {
      const res = await deleteCategory(
        cat.id,
        cat.product_count > 0 ? reassignTargetId : null
      );
      if (res.error) {
        setError(res.error);
        return;
      }
      setDeleteTargetId(null);
      setReassignTargetId("");
      await refreshFromServer();
      toast({
        title: "Category deleted",
        description:
          cat.product_count > 0
            ? `"${cat.name}" deleted and ${cat.product_count} product(s) safely reassigned.`
            : `"${cat.name}" removed from catalog.`,
        variant: "success",
      });
    } catch {
      setError("Failed to delete category.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleRestoreDefaults() {
    if (!canManageCategories) return;
    setError("");
    setRestoring(true);
    try {
      const res = await restoreIndustryDefaultCategories();
      if (res.error) {
        setError(res.error);
        return;
      }
      await refreshFromServer();
      toast({
        title: "Industry defaults checked",
        description:
          res.seededCount && res.seededCount > 0
            ? `Added ${res.seededCount} ${industry.displayName} starter categories.`
            : `All ${industry.displayName} default categories are already present.`,
        variant: "success",
      });
    } catch {
      setError("Failed to restore industry defaults.");
    } finally {
      setRestoring(false);
    }
  }

  return (
    <Dialog open={isOpen} onClose={onClose} maxWidthClass="max-w-2xl">
      <DialogHeader
        title="Manage Product Categories"
        description={`${businessName} • Isolated strictly to your selected store`}
        onClose={onClose}
      />

      <DialogContent className="space-y-4">
        {/* Active Industry Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs">
            <Badge variant="brand">
              <CategoryIcon name={industry.icon} className="h-3.5 w-3.5" />
              <span>{industry.displayName}</span>
            </Badge>
            <span className="text-[var(--slate-secondary)]">
              {categories.length}{" "}
              {categories.length === 1 ? "category" : "categories"} configured
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {canManageCategories && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={restoring}
                onClick={handleRestoreDefaults}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              >
                Restore Defaults
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={refreshFromServer}
              disabled={refreshing}
              title="Refresh categories"
              aria-label="Refresh categories"
            >
              {refreshing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-[#DC2626]/25 bg-[var(--danger-subtle)] p-3 text-xs text-[#DC2626]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Create Custom Category */}
        {canManageCategories ? (
          <form
            onSubmit={handleCreate}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 space-y-2.5"
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--foreground)]">
              <FolderPlus className="h-3.5 w-3.5 text-[var(--brand-text)]" />
              <span>Add Custom Category</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
              <div className="sm:col-span-2">
                <Input
                  id="category-manager-new-name"
                  name="categoryName"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Category name *"
                  aria-label="New category name"
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  id="category-manager-new-desc"
                  name="categoryDescription"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Optional description"
                  aria-label="New category description"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                loading={creating}
                leftIcon={<Plus className="h-3.5 w-3.5" />}
              >
                Add
              </Button>
            </div>
          </form>
        ) : (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 px-3.5 py-2.5 text-xs text-[var(--slate-secondary)]">
            Only business owners and admins can add, rename, or delete categories.
          </div>
        )}

        {/* Category List */}
        {categories.length === 0 ? (
          <EmptyState
            icon={<Layers className="h-5 w-5" />}
            title="No categories found"
            description={`This store currently has no product categories. Add a custom category above${
              canManageCategories
                ? ` or restore ${industry.displayName} starter defaults.`
                : "."
            }`}
            action={
              canManageCategories && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={restoring}
                  onClick={handleRestoreDefaults}
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                >
                  Seed {industry.displayName} Defaults
                </Button>
              )
            }
          />
        ) : (
          <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface)]">
            {categories.map((cat) => {
              const isEditing = editingId === cat.id;
              const isDeleting = deleteTargetId === cat.id;
              const alternatives = categories.filter((c) => c.id !== cat.id);

              return (
                <div key={cat.id} className="p-3.5 space-y-2.5">
                  {isEditing ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <Input
                          id={`edit-category-name-${cat.id}`}
                          name="editCategoryName"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Category name *"
                          aria-label={`Edit name for ${cat.name}`}
                        />
                        <Input
                          id={`edit-category-desc-${cat.id}`}
                          name="editCategoryDescription"
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          placeholder="Optional description"
                          aria-label={`Edit description for ${cat.name}`}
                        />
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingId(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          loading={savingEdit}
                          onClick={() => handleSaveEdit(cat.id)}
                        >
                          Save Changes
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--foreground)]">
                            {cat.name}
                          </span>
                          <Badge variant={cat.is_default ? "brand" : "neutral"}>
                            {cat.is_default ? "Default" : "Custom"}
                          </Badge>
                          <Badge
                            variant={cat.product_count > 0 ? "info" : "neutral"}
                            className="font-mono tabular-nums"
                          >
                            {cat.product_count}{" "}
                            {cat.product_count === 1 ? "product" : "products"}
                          </Badge>
                        </div>
                        {cat.description && (
                          <p className="text-xs text-[var(--slate-secondary)]">
                            {cat.description}
                          </p>
                        )}
                      </div>

                      {canManageCategories && (
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => startEdit(cat)}
                            title={`Edit ${cat.name}`}
                            aria-label={`Edit category ${cat.name}`}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => startDelete(cat)}
                            title={`Delete ${cat.name}`}
                            aria-label={`Delete category ${cat.name}`}
                            className="hover:bg-[var(--danger-subtle)] hover:text-[#DC2626]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  )}

                  {isDeleting && (
                    <div className="rounded-lg border border-[#DC2626]/25 bg-[var(--danger-subtle)] p-3 space-y-2.5 text-xs">
                      {cat.product_count > 0 ? (
                        <>
                          <p className="font-medium text-[#DC2626]">
                            &ldquo;{cat.name}&rdquo; has {cat.product_count}{" "}
                            assigned{" "}
                            {cat.product_count === 1 ? "product" : "products"}.
                            Reassign them to another category before deleting:
                          </p>
                          {alternatives.length > 0 ? (
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                              <div className="flex-1">
                                <Select
                                  id={`reassign-category-${cat.id}`}
                                  name="reassignCategoryId"
                                  value={reassignTargetId}
                                  onChange={(e) =>
                                    setReassignTargetId(e.target.value)
                                  }
                                  aria-label="Reassign products to category"
                                >
                                  {alternatives.map((alt) => (
                                    <option key={alt.id} value={alt.id}>
                                      {alt.name}
                                    </option>
                                  ))}
                                </Select>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setDeleteTargetId(null)}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  type="button"
                                  variant="danger"
                                  size="sm"
                                  loading={deleting}
                                  onClick={() => handleConfirmDelete(cat)}
                                >
                                  Reassign &amp; Delete
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[var(--foreground)]">
                                Create at least one other category first to
                                reassign these products.
                              </span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setDeleteTargetId(null)}
                              >
                                Close
                              </Button>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium text-[#DC2626]">
                            Delete unused category &ldquo;{cat.name}&rdquo;?
                          </span>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeleteTargetId(null)}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              loading={deleting}
                              onClick={() => handleConfirmDelete(cat)}
                            >
                              Confirm Delete
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </DialogContent>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Done
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
