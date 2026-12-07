import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "neutral"
  | "brand"
  | "success"
  | "warning"
  | "danger"
  | "info";

const variantClasses: Record<BadgeVariant, string> = {
  neutral:
    "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--slate-secondary)]",
  brand:
    "border-blue-500/20 bg-blue-500/10 text-blue-600 dark:text-blue-400",
  success:
    "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  warning:
    "border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  danger:
    "border-red-500/20 bg-red-500/10 text-red-700 dark:text-red-400",
  info:
    "border-sky-500/20 bg-sky-500/10 text-sky-700 dark:text-sky-400",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({
  className,
  variant = "neutral",
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium leading-tight",
        variantClasses[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
