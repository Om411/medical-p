import { Suspense } from "react";
import { listBusinesses } from "@/lib/businesses";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">Post-Call WhatsApp Digital Card</h1>
      <p className="mt-2 text-sm text-zinc-500">
        Businesses that send a digital card to callers after a phone call.
      </p>
      <Suspense fallback={<p className="mt-8 text-sm text-zinc-500">Loading businesses…</p>}>
        <BusinessList />
      </Suspense>
    </main>
  );
}

async function BusinessList() {
  const businesses = await listBusinesses();

  if (businesses.length === 0) {
    return (
      <p className="mt-8 text-sm text-zinc-500">
        No businesses yet. Run <code>npm run db:seed</code>.
      </p>
    );
  }

  return (
    <ul className="mt-8 space-y-6">
      {businesses.map((business) => (
        <li
          key={business.id}
          className="rounded-xl border border-zinc-200 p-6 dark:border-zinc-800"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-medium">{business.name}</h2>
            <span
              className={
                business.autoReplyEnabled
                  ? "rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-800"
                  : "rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600"
              }
            >
              {business.autoReplyEnabled ? "Auto-reply on" : "Auto-reply off"}
            </span>
          </div>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm text-zinc-600 dark:text-zinc-400">
            <dt>Phone</dt>
            <dd>{business.phone}</dd>
            <dt>Cooldown</dt>
            <dd>{business.cooldownMinutes} minutes</dd>
            <dt>Calls logged</dt>
            <dd>{business._count.callLogs}</dd>
          </dl>
          <pre className="mt-4 whitespace-pre-wrap rounded-lg bg-[#dcf8c6] p-4 font-sans text-sm text-zinc-900">
            {business.cardMessage}
          </pre>
        </li>
      ))}
    </ul>
  );
}
