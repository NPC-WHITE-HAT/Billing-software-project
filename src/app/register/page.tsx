"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { ArrowRight, AlertCircle, CheckCircle2 } from "lucide-react";
import { AuthShell, PasswordInput } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";

export default function RegisterPage() {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [emailConfirmationPending, setEmailConfirmationPending] =
    useState(false);

  async function handleRegister(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    setEmailConfirmationPending(false);

    if (fullName.trim().length < 2) {
      setErrorMessage("Please enter your full name.");
      return;
    }

    if (password.length < 8) {
      setErrorMessage("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();
      const redirectUrl = `${window.location.origin}/auth/callback?next=/onboarding`;

      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
          },
          emailRedirectTo: redirectUrl,
        },
      });

      if (error) {
        throw error;
      }

      if (data.session) {
        setSuccessMessage(
          "Account created successfully! Preparing store setup..."
        );
        router.push("/onboarding");
        router.refresh();
      } else {
        setEmailConfirmationPending(true);
        setSuccessMessage(
          "Registration successful! Please check your email inbox to confirm your account."
        );
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={
        emailConfirmationPending
          ? "Check your email"
          : "Create your owner account"
      }
      subtitle={
        emailConfirmationPending
          ? "One more step to verify your account"
          : "Set up your account to start managing your business"
      }
    >
      {emailConfirmationPending ? (
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--success-subtle)] text-[#16A34A]">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="text-sm leading-relaxed text-[var(--slate-secondary)]">
            We sent a confirmation link to{" "}
            <span className="font-semibold text-[var(--foreground)]">
              {email}
            </span>
            . Confirm your email address to finish creating your owner account.
          </p>
          <Link
            href="/login"
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#7C3AED] px-4 text-sm font-medium text-white transition-colors hover:bg-[#6D28D9]"
          >
            Return to login
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <>
          {errorMessage && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-lg border border-[#DC2626]/25 bg-[var(--danger-subtle)] p-3 text-xs text-[#DC2626]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="mb-5 flex items-start gap-2.5 rounded-lg border border-[#16A34A]/25 bg-[var(--success-subtle)] p-3 text-xs text-[#16A34A]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-4">
            <FormField label="Full Name" htmlFor="register-full-name" required>
              <Input
                id="register-full-name"
                name="fullName"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Rajesh Kumar"
              />
            </FormField>

            <FormField label="Email Address" htmlFor="register-email" required>
              <Input
                id="register-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rajesh@yourbusiness.com"
              />
            </FormField>

            <FormField
              label="Password (min 8 characters)"
              htmlFor="register-password"
              required
            >
              <PasswordInput
                id="register-password"
                name="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </FormField>

            <FormField
              label="Confirm Password"
              htmlFor="register-confirm-password"
              required
            >
              <PasswordInput
                id="register-confirm-password"
                name="confirmPassword"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
              />
            </FormField>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              className="w-full"
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              Create Owner Account
            </Button>
          </form>

          <div className="mt-6 border-t border-[var(--border)] pt-5 text-center">
            <p className="text-xs text-[var(--slate-secondary)]">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-semibold text-[var(--brand-text)] hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        </>
      )}
    </AuthShell>
  );
}
