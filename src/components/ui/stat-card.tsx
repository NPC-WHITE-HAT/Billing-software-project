import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "./card";

export type StatCardTone =
  | "neutral"
  | "brand"
  | "success"
  | "warning"
  | "danger";

const toneClasses: Record<StatCardTone, string> = {
  neutral: "bg-[var(--surface-muted)] text-[var(--foreground)]",
  brand: "bg-[var(--brand-subtle)] text-[var(--brand-text)]",
  success: "bg-[var(--success-subtle)] text-[#16A34A]",
  warning: "bg-[var(--warning-subtle)] text-[#D97706]",
  danger: "bg-[var(--danger-subtle)] text-[#DC2626]",
};

export interface StatCardProps {
  label: string;
  value: React.ReactNode;
  detail?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: StatCardTone;
  actionLabel?: string;
  actionHref?: string;
  valueClassName?: string;
  className?: string;
}

export function StatCard({
  label,
  value,
  detail,
  icon,
  tone = "neutral",
  actionLabel,
  actionHref,
  valueClassName,
  className,
}: StatCardProps) {
  return (
    <Card className={className}>
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium uppercase tracking-wider text-[var(--slate-secondary)]">
            {label}
          </span>
          {icon && (
            <div
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                toneClasses[tone]
              )}
            >
              {icon}
            </div>
          )}
        </div>

        <div
          className={cn(
            "mt-3 font-mono text-2xl font-semibold tracking-tight text-[var(--foreground)] tabular-nums",
            valueClassName
          )}
        >
          {value}
        </div>

        {(detail || (actionLabel && actionHref)) && (
          <div className="mt-2 flex items-center justify-between gap-2 text-xs text-[var(--slate-secondary)]">
            <div className="min-w-0 truncate">{detail}</div>
            {actionLabel && actionHref && (
              <Link
                href={actionHref}
                className="shrink-0 font-medium text-[var(--brand-text)] hover:underline"
              >
                {actionLabel}
              </Link>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
