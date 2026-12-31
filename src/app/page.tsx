import { redirect } from "next/navigation";
import { Suspense } from "react";
import Dashboard from "./dashboard";
import { hasValidDashboardSession } from "@/lib/auth";
import { DEFAULT_BUSINESS_SLUG, listBusinesses } from "@/lib/businesses";

export default function Home() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <AuthenticatedDashboard />
    </Suspense>
  );
}

async function AuthenticatedDashboard() {
  if (!(await hasValidDashboardSession())) redirect("/login");
  return <DashboardData />;
}

async function DashboardData() {
  const businesses = await listBusinesses();
  const business =
    businesses.find((item) => item.slug === DEFAULT_BUSINESS_SLUG) ?? businesses[0];

  if (!business) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f4f7f5] px-6 text-center">
        <div className="max-w-sm rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
          <h1 className="text-xl font-bold text-zinc-900">No business found</h1>
          <p className="mt-2 text-sm leading-6 text-zinc-500">
            Run <code className="rounded bg-zinc-100 px-1.5 py-0.5">npm run db:seed</code> to
            create Welfare Medicine Shoppe.
          </p>
        </div>
      </main>
    );
  }

  return <Dashboard initialBusiness={business} />;
}

function DashboardSkeleton() {
  return (
    <main className="min-h-screen animate-pulse bg-[#f4f7f5]">
      <div className="h-28 border-b border-zinc-200 bg-white" />
      <div className="mx-auto grid w-full max-w-7xl gap-5 px-4 py-5 sm:px-6 lg:grid-cols-2 lg:px-8">
        <div className="h-[620px] rounded-3xl bg-white" />
        <div className="h-[620px] rounded-3xl bg-white" />
      </div>
    </main>
  );
}
