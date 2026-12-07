import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, getCurrentBusinessContext } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = {
  title: "QELANTO — Business OS",
  description: "Multi-industry retail billing, inventory, and business management.",
  icons: {
    icon: "/logo.jpg",
    shortcut: "/logo.jpg",
    apple: "/logo.jpg",
  },
};

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const context = await getCurrentBusinessContext();

  if (!context) {
    redirect("/onboarding");
  }

  return (
    <AppShell
      business={{
        name: context.business.name,
        category: context.business.category,
        categorySlug: context.business.categorySlug,
        currency: context.business.currency,
        timezone: context.business.timezone,
      }}
      user={{
        fullName: context.user.fullName,
        email: context.user.email,
      }}
      role={context.membership.role}
    >
      {children}
    </AppShell>
  );
}
