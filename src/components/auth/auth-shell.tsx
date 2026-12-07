"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { Eye, EyeOff, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import { Card, CardContent } from "@/components/ui/card";
import { Input, type InputProps } from "@/components/ui/input";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <main className="public-auth relative flex min-h-screen flex-col items-center justify-center bg-[var(--background)] p-4 text-[var(--foreground)] sm:p-6">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--slate-secondary)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] cursor-pointer"
        >
          {isDark ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>
      </div>

      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link
            href="/"
            className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xs"
          >
            <Image
              src="/logo.jpg"
              alt="QELANTO Logo"
              width={56}
              height={56}
              className="h-full w-full object-cover"
              priority
            />
          </Link>
          <p className="text-xs font-bold uppercase tracking-widest text-[#2563EB]">
            QELANTO Business OS
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--foreground)]">
            {title}
          </h1>
          <p className="mt-1 text-sm text-[var(--slate-secondary)]">
            {subtitle}
          </p>
        </div>

        <Card>
          <CardContent className="p-6 sm:p-7">{children}</CardContent>
        </Card>
      </div>
    </main>
  );
}

export const PasswordInput = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, ...props }, ref) => {
    const [visible, setVisible] = React.useState(false);

    return (
      <div className="relative">
        <Input
          ref={ref}
          type={visible ? "text" : "password"}
          className={`pr-10 ${className || ""}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--slate-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] cursor-pointer"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </button>
      </div>
    );
  }
);
PasswordInput.displayName = "PasswordInput";
