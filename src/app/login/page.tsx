import type { Metadata } from "next";
import { LockKeyhole, LoaderCircle, LogIn, MessageCircle } from "lucide-react";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { hasValidDashboardSession } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Sign in | Welfare Medicine Shoppe",
};

type LoginPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginForm searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginForm({ searchParams }: LoginPageProps) {
  if (await hasValidDashboardSession()) redirect("/");
  const error = (await searchParams).error;

  return (
    <main className="grid min-h-screen place-items-center bg-[#f4f7f5] px-4 py-10 text-[#16231c]">
      <section className="w-full max-w-md overflow-hidden rounded-3xl border border-emerald-950/10 bg-white shadow-xl shadow-emerald-950/[0.06]">
        <div className="bg-[#087c5b] px-6 py-7 text-white sm:px-8">
          <div className="flex items-center gap-3.5">
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/20">
              <MessageCircle aria-hidden="true" size={25} strokeWidth={2.3} />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.17em] text-emerald-100">
                Digital Card
              </p>
              <h1 className="mt-0.5 text-xl font-bold tracking-tight">
                Welfare Medicine Shoppe
              </h1>
            </div>
          </div>
        </div>

        <div className="px-6 py-7 sm:px-8 sm:py-8">
          <div className="flex items-start gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-[#087c5b]">
              <LockKeyhole aria-hidden="true" size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-zinc-900">Shop dashboard</h2>
              <p className="mt-1 text-sm leading-6 text-zinc-500">
                Enter the shop password to manage automatic WhatsApp replies.
              </p>
            </div>
          </div>

          <form action="/api/auth/login" className="mt-6 space-y-4" method="post">
            <label className="block">
              <span className="mb-2 block text-sm font-bold text-zinc-700">Password</span>
              <input
                autoComplete="current-password"
                autoFocus
                className="h-12 w-full rounded-xl border border-zinc-200 px-4 text-base outline-none transition placeholder:text-zinc-400 focus:border-[#18a878] focus:ring-4 focus:ring-emerald-100"
                maxLength={256}
                name="password"
                placeholder="Enter shop password"
                required
                type="password"
              />
            </label>

            {error && (
              <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">
                The password is incorrect. Please try again.
              </p>
            )}

            <button
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#16231c] px-5 text-sm font-bold text-white transition hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087c5b]"
              type="submit"
            >
              <LogIn aria-hidden="true" size={18} />
              Sign in
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}

function LoginFallback() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f4f7f5] text-[#087c5b]">
      <LoaderCircle aria-label="Loading sign in" className="animate-spin" size={28} />
    </main>
  );
}
