import { redirect } from "next/navigation";
import { getCurrentUser, getCurrentBusinessContext } from "@/lib/auth";
import OnboardingForm from "./onboarding-form";

export const metadata = {
  title: "Shop Onboarding | Qelanto Business OS",
};

export default async function OnboardingPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/onboarding");
  }

  // Check if business already exists
  const existing = await getCurrentBusinessContext();
  if (existing) {
    redirect("/dashboard");
  }

  return (
    <main className="public-auth flex min-h-screen flex-col justify-center bg-[var(--background)] px-4 py-8 text-[var(--foreground)] selection:bg-[#7C3AED] selection:text-white sm:px-6 sm:py-12 lg:px-8">
      <div className="mx-auto w-full max-w-5xl">
        <OnboardingForm userEmail={user.email || ""} />
      </div>
    </main>
  );
}

