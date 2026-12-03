"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ReceiptText, ShieldCheck, Clock, Sun, Moon } from "lucide-react";
import { useEffect, useState } from "react";
import { DEFAULT_BUSINESS_TIMEZONE } from "@/lib/categories/registry";

interface TopbarProps {
  businessName: string;
  currency: string;
  timezone?: string;
}

export default function Topbar({
  businessName,
  currency,
  timezone = DEFAULT_BUSINESS_TIMEZONE,
}: TopbarProps) {
  const router = useRouter();
  const [time, setTime] = useState<string>("");
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("qelanto-theme") === "dark";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        router.push("/billing");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router]);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    window.localStorage.setItem("qelanto-theme", next ? "dark" : "light");
  };

  useEffect(() => {
    const updateTime = () => {
      try {
        setTime(
          new Intl.DateTimeFormat("en-IN", {
            timeZone: timezone || DEFAULT_BUSINESS_TIMEZONE,
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
            timeZoneName: "short",
          }).format(new Date())
        );
      } catch {
        setTime(
          new Intl.DateTimeFormat("en-IN", {
            timeZone: DEFAULT_BUSINESS_TIMEZONE,
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
            timeZoneName: "short",
          }).format(new Date())
        );
      }
    };
    updateTime();
    const interval = setInterval(updateTime, 60_000);
    return () => clearInterval(interval);
  }, [timezone]);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="truncate text-sm font-semibold text-slate-800">{businessName}</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
            {currency}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        {time && (
          <div className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-500 sm:flex">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            <span>{time}</span>
          </div>
        )}

        <div className="hidden items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-700 md:flex">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Multi-Industry OS</span>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
          title={isDark ? "Switch to light theme" : "Switch to dark theme"}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100"
        >
          {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
        </button>

        <Link
          href="/billing"
          className="flex shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 sm:px-4"
        >
          <ReceiptText className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Create Invoice (F2)</span>
          <span className="sm:hidden">Invoice</span>
        </Link>
      </div>
    </header>
  );
}
