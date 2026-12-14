import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AccountDashboardClient } from "@/components/AccountDashboardClient";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/account");
  }

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f4f6fa]" />}>
      <AccountDashboardClient initialUser={user} />
    </Suspense>
  );
}
