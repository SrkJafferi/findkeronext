import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/admin");
  }

  if (user.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#f4f6fa] flex items-center justify-center p-6">
        <div className="bg-white border border-[#e6e8ee] rounded-3xl p-8 max-w-md w-full text-center space-y-4">
          <h1 className="font-display text-2xl font-extrabold text-[#0f1d36]">
            Admin Access Required
          </h1>
          <p className="text-sm text-[#6c7791]">
            You are signed in as <b>{user.email}</b> ({user.role}), which does not have
            administrator permissions.
          </p>
          <div className="flex gap-3 justify-center pt-2">
            <Link
              href="/account"
              className="px-4 py-2.5 rounded-xl bg-[#0f8a5f] text-white text-sm font-bold"
            >
              Go to My Account
            </Link>
            <Link
              href="/"
              className="px-4 py-2.5 rounded-xl border border-[#e6e8ee] text-sm font-semibold"
            >
              Marketplace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <AdminDashboardClient user={user} />;
}
