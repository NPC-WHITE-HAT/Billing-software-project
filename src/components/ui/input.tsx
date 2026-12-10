"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, type = "text", ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        className={cn(
          "flex h-9 w-full rounded-lg border bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--foreground)]",
          "placeholder:text-[var(--slate-secondary)]",
          "transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]/30 focus-visible:border-[#7C3AED]",
          "disabled:cursor-not-allowed disabled:opacity-50",
          error
            ? "border-[#DC2626] focus-visible:border-[#DC2626] focus-visible:ring-[#DC2626]/30"
            : "border-[var(--border)]",
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={cn(
          "flex min-h-[80px] w-full rounded-lg border bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)]",
          "placeholder:text-[var(--slate-secondary)]",
          "transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED]/30 focus-visible:border-[#7C3AED]",
          "disabled:cursor-not-allowed disabled:opacity-50",
          error
            ? "border-[#DC2626] focus-visible:border-[#DC2626] focus-visible:ring-[#DC2626]/30"
            : "border-[var(--border)]",
          className
        )}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      "block text-xs font-medium text-[var(--foreground)] mb-1.5",
      className
    )}
    {...props}
  />
));
Label.displayName = "Label";

export function FormError({
  message,
  className,
}: {
  message?: string | null;
  className?: string;
}) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className={cn("mt-1.5 text-xs font-medium text-[#DC2626]", className)}
    >
      {message}
    </p>
  );
}

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1", className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {required && (
          <span className="ml-0.5 text-[#DC2626]" aria-hidden="true">
            *
          </span>
        )}
      </Label>
      {children}
      {hint && !error && (
        <p className="text-xs text-[var(--slate-secondary)]">{hint}</p>
      )}
      <FormError message={error} />
    </div>
  );
}
