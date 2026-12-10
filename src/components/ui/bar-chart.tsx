import { cn, formatCurrency } from "@/lib/utils";

export interface BarChartDatum {
  key: string;
  label: string;
  value: number;
  sublabel?: string;
}

export interface RevenueBarChartProps {
  data: BarChartDatum[];
  currency?: string;
  emptyText?: string;
  className?: string;
}

export function RevenueBarChart({
  data,
  currency = "INR",
  emptyText = "No revenue activity recorded for this range.",
  className,
}: RevenueBarChartProps) {
  if (data.length === 0) {
    return (
      <div
        className={cn(
          "flex h-36 items-center justify-center rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/30 text-xs text-[var(--slate-secondary)]",
          className
        )}
      >
        {emptyText}
      </div>
    );
  }

  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const gridColsClass =
    data.length <= 7
      ? "grid-cols-7"
      : data.length <= 10
        ? "grid-cols-10"
        : "grid-cols-12";

  return (
    <div className={cn("min-w-0 w-full space-y-2", className)}>
      <div
        className={cn(
          "h-40 items-end gap-2 pt-6 sm:gap-3",
          data.length <= 7
            ? `grid ${gridColsClass}`
            : data.length <= 12
              ? `flex overflow-x-auto pb-1 sm:grid ${gridColsClass}`
              : "flex overflow-x-auto pb-1"
        )}
        role="img"
        aria-label="Revenue trend chart"
      >
        {data.map((item, idx) => {
          const pct = Math.max(
            Math.round((item.value / maxVal) * 100),
            item.value > 0 ? 10 : 4
          );
          const formatted = formatCurrency(item.value, currency);
          return (
            <div
              key={item.key}
              className={cn(
                "group relative flex h-full min-w-0 flex-col items-center justify-end gap-1.5",
                data.length > 12
                  ? "min-w-[44px] flex-1"
                  : data.length > 7 && "min-w-[38px] flex-1 sm:min-w-0"
              )}
            >
              {/* Hover value pill */}
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute -top-1 z-10 whitespace-nowrap rounded-md border border-[var(--border)] bg-[var(--foreground)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--background)] opacity-0 shadow-xs transition-opacity group-hover:opacity-100",
                  idx === 0 && "left-0",
                  idx === data.length - 1 && data.length > 1 && "right-0"
                )}
              >
                {formatted}
              </div>

              <div className="flex w-full max-w-[40px] flex-1 items-end">
                <div
                  title={`${item.label}: ${formatted}${item.sublabel ? ` (${item.sublabel})` : ""}`}
                  style={{ height: `${pct}%` }}
                  className={cn(
                    "w-full rounded-t-md transition-all",
                    item.value > 0
                      ? "bg-[#7C3AED] group-hover:bg-[#6D28D9]"
                      : "bg-[var(--surface-muted)]"
                  )}
                />
              </div>

              <span className="max-w-full truncate text-[11px] font-medium text-[var(--slate-secondary)]">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
