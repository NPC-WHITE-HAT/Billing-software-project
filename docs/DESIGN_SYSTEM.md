# QELANTO Design System

## Brand & Semantic Tokens (`src/app/globals.css`)
- **Primary Navy**: `#101828` (`--navy` in light mode)
- **Primary Blue**: `#2563EB` (`--brand`, hover `#1D4ED8`)
- **Secondary Slate**: `#64748B` (`--slate-secondary`)
- **Light Background**: `#F8FAFC` (`--background`), Surface `#FFFFFF` (`--surface`), Muted `#F1F5F9` (`--surface-muted`)
- **Dark Background**: `#0B1120` (`--background`), Surface `#111827` (`--surface`), Muted `#1E293B` (`--surface-muted`)
- **Semantic Status**: Success `#16A34A`, Warning `#D97706`, Danger `#DC2626`
- **Typography**: Inter / system sans-serif (`--font-geist-sans`), monospace (`--font-geist-mono`) with `.tabular-nums` for financial alignment.
- **Accessibility**: Focus-visible rings, semantic HTML landmarks, `prefers-reduced-motion` support, and startup theme script in `src/app/layout.tsx` to prevent theme flash.

## Theme System (`src/components/theme/theme-provider.tsx`)
- Supports `light` and `dark` modes via `.dark` class on `<html>`.
- Respects `prefers-color-scheme: dark` on first visit and persists choice in `localStorage` (`qelanto-theme`).
- Syncs across tabs via `storage` event listener.

## Shared UI Components (`src/components/ui/`)
- `button.tsx`: `Button` (`primary`, `secondary`, `outline`, `ghost`, `danger`, `success`, `loading` state)
- `input.tsx`: `Input`, `Textarea`, `Label`, `FormField`, `FormError`
- `select.tsx`: `Select`
- `search-input.tsx`: `SearchInput` with clear action and optional keyboard shortcut badge
- `badge.tsx`: `Badge` (`neutral`, `brand`, `success`, `warning`, `danger`, `info`)
- `card.tsx`: `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`
- `table.tsx`: `TableContainer`, `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`, `Pagination`
- `tabs.tsx`: `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`
- `dialog.tsx`: `Dialog`, `DialogHeader`, `DialogContent`, `DialogFooter`, `ConfirmDialog`
- `drawer.tsx`: `Drawer` (mobile navigation & slide-over panels)
- `tooltip.tsx`: `Tooltip`
- `skeleton.tsx`: `Skeleton`, `CardSkeleton`, `TableSkeleton`
- `states.tsx`: `Breadcrumbs`, `PageHeader`, `EmptyState`, `ErrorState`
- `toast.tsx`: `ToastProvider`, `useToast`
