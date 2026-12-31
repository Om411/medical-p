"use client";

import {
  Bold,
  Check,
  ChevronDown,
  Clock3,
  Copy,
  FlaskConical,
  Italic,
  LoaderCircle,
  LogOut,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  Save,
  Send,
  Settings2,
  Strikethrough,
  X,
} from "lucide-react";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";

const BUSINESS_SLUG = "welfare-medicine-shoppe";

const cooldownOptions = [
  { value: 1440, label: "Once per 24 hours" },
  { value: 60, label: "Once per 1 hour" },
  { value: 10080, label: "Once per 7 days" },
  { value: 0, label: "Always send" },
];

const emojiOptions = ["💊", "🏥", "📞", "📍", "⏰", "🙏"];

type Business = {
  id: string;
  slug: string;
  name: string;
  phone: string;
  cardMessage: string;
  cooldownMinutes: number;
  autoReplyEnabled: boolean;
};

type CallStatus =
  | "SENT"
  | "DRY_RUN"
  | "SKIPPED_COOLDOWN"
  | "SKIPPED_DISABLED"
  | "FAILED";

type CallLog = {
  id: string;
  callerPhone: string;
  status: CallStatus;
  createdAt: string;
};

type Toast = { tone: "success" | "error"; message: string };

const statusStyles: Record<CallStatus, string> = {
  SENT: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  DRY_RUN: "bg-sky-50 text-sky-700 ring-sky-600/15",
  SKIPPED_COOLDOWN: "bg-amber-50 text-amber-800 ring-amber-600/20",
  SKIPPED_DISABLED: "bg-zinc-100 text-zinc-600 ring-zinc-500/15",
  FAILED: "bg-rose-50 text-rose-700 ring-rose-600/15",
};

const statusLabels: Record<CallStatus, string> = {
  SENT: "SENT",
  DRY_RUN: "DRY_RUN",
  SKIPPED_COOLDOWN: "SKIPPED_COOLDOWN",
  SKIPPED_DISABLED: "SKIPPED_DISABLED",
  FAILED: "FAILED",
};

export default function Dashboard({ initialBusiness }: { initialBusiness: Business }) {
  const [business, setBusiness] = useState(initialBusiness);
  const [message, setMessage] = useState(initialBusiness.cardMessage);
  const [cooldownMinutes, setCooldownMinutes] = useState(initialBusiness.cooldownMinutes);
  const [logs, setLogs] = useState<CallLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [testPhone, setTestPhone] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ status?: CallStatus; message: string } | null>(
    null,
  );
  const [toast, setToast] = useState<Toast | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const showToast = useCallback((nextToast: Toast) => {
    setToast(nextToast);
    window.setTimeout(() => setToast(null), 3000);
  }, []);

  const loadLogs = useCallback(async () => {
    try {
      const response = await fetch(`/api/logs?slug=${BUSINESS_SLUG}`, { cache: "no-store" });
      ensureAuthenticated(response);
      const data = (await response.json()) as { logs?: CallLog[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not load call activity");
      setLogs(data.logs ?? []);
    } catch (error) {
      showToast({ tone: "error", message: getErrorMessage(error) });
    } finally {
      setLogsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let cancelled = false;

    fetch(`/api/logs?slug=${BUSINESS_SLUG}`, { cache: "no-store" })
      .then(async (response) => {
        ensureAuthenticated(response);
        const data = (await response.json()) as { logs?: CallLog[]; error?: string };
        if (!response.ok) throw new Error(data.error ?? "Could not load call activity");
        return data.logs ?? [];
      })
      .then((nextLogs) => {
        if (!cancelled) setLogs(nextLogs);
      })
      .catch((error: unknown) => {
        if (!cancelled) showToast({ tone: "error", message: getErrorMessage(error) });
      })
      .finally(() => {
        if (!cancelled) setLogsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [showToast]);

  async function updateBusiness(update: Partial<Business>) {
    const response = await fetch(`/api/business?slug=${BUSINESS_SLUG}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(update),
    });
    ensureAuthenticated(response);
    const data = (await response.json()) as { business?: Business; error?: string };
    if (!response.ok || !data.business) {
      throw new Error(data.error ?? "Could not save changes");
    }
    setBusiness(data.business);
    return data.business;
  }

  async function handleSave() {
    setSaving(true);
    try {
      const updated = await updateBusiness({ cardMessage: message, cooldownMinutes });
      setMessage(updated.cardMessage);
      setCooldownMinutes(updated.cooldownMinutes);
      showToast({ tone: "success", message: "Digital card saved" });
    } catch (error) {
      showToast({ tone: "error", message: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle() {
    const nextValue = !business.autoReplyEnabled;
    setToggling(true);
    try {
      await updateBusiness({ autoReplyEnabled: nextValue });
      showToast({
        tone: "success",
        message: nextValue ? "Auto-reply switched on" : "Auto-reply switched off",
      });
    } catch (error) {
      showToast({ tone: "error", message: getErrorMessage(error) });
    } finally {
      setToggling(false);
    }
  }

  function insertAtCursor(text: string, closingText = "") {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = message.slice(start, end);
    const inserted = selected ? `${text}${selected}${closingText}` : text;
    const nextMessage = `${message.slice(0, start)}${inserted}${message.slice(end)}`;
    setMessage(nextMessage);

    requestAnimationFrame(() => {
      textarea.focus();
      const nextCursor = selected
        ? start + inserted.length
        : start + text.length - closingText.length;
      textarea.setSelectionRange(nextCursor, nextCursor);
    });
  }

  function insertFormatting(marker: "*" | "_" | "~", placeholder: string) {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const hasSelection = textarea.selectionStart !== textarea.selectionEnd;
    if (hasSelection) insertAtCursor(marker, marker);
    else insertAtCursor(`${marker}${placeholder}${marker}`);
  }

  async function handleTest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTesting(true);
    setTestResult(null);

    try {
      const response = await fetch("/api/test-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ callerPhone: testPhone, businessPhone: business.phone }),
      });
      ensureAuthenticated(response);
      const data = (await response.json()) as {
        status?: CallStatus;
        error?: string;
      };

      if (!data.status) throw new Error(data.error ?? "Simulation failed");
      setTestResult({
        status: data.status,
        message: resultMessage(data.status),
      });
      await loadLogs();
    } catch (error) {
      setTestResult({ message: getErrorMessage(error) });
    } finally {
      setTesting(false);
    }
  }

  const hasUnsavedChanges =
    message !== business.cardMessage || cooldownMinutes !== business.cooldownMinutes;

  return (
    <main className="min-h-screen bg-[#f4f7f5] text-[#16231c]">
      <header className="border-b border-emerald-950/10 bg-white">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#087c5b] text-white shadow-sm shadow-emerald-900/15">
              <MessageCircle aria-hidden="true" size={25} strokeWidth={2.3} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.17em] text-[#087c5b]">
                Digital Card
              </p>
              <h1 className="truncate text-xl font-bold tracking-[-0.02em] text-[#15271e] sm:text-2xl">
                {business.name}
              </h1>
              <a
                className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-medium text-zinc-500 transition hover:text-[#087c5b]"
                href={`tel:${business.phone}`}
              >
                <Phone aria-hidden="true" size={14} />
                {business.phone}
              </a>
            </div>
          </div>

          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-stretch">
            <div className="flex flex-1 items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-[#fafcfb] p-3.5 sm:min-w-72">
              <div>
                <p className="text-sm font-bold text-zinc-900">
                  Auto-Reply{" "}
                  <span
                    className={business.autoReplyEnabled ? "text-[#087c5b]" : "text-zinc-500"}
                  >
                    {business.autoReplyEnabled ? "ON" : "OFF"}
                  </span>
                </p>
                <p className="text-xs text-zinc-500">
                  {business.autoReplyEnabled
                    ? "Sending cards automatically"
                    : "Automatic sending is paused"}
                </p>
              </div>
              <button
                aria-checked={business.autoReplyEnabled}
                aria-label={`Turn auto-reply ${business.autoReplyEnabled ? "off" : "on"}`}
                className={`relative h-9 w-16 shrink-0 rounded-full p-1 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087c5b] disabled:cursor-wait disabled:opacity-60 ${
                  business.autoReplyEnabled ? "bg-[#18a878]" : "bg-zinc-300"
                }`}
                disabled={toggling}
                onClick={handleToggle}
                role="switch"
                type="button"
              >
                <span
                  className={`grid size-7 place-items-center rounded-full bg-white shadow-sm transition-transform ${
                    business.autoReplyEnabled ? "translate-x-7" : "translate-x-0"
                  }`}
                >
                  {toggling ? (
                    <LoaderCircle
                      aria-hidden="true"
                      className="animate-spin text-zinc-500"
                      size={15}
                    />
                  ) : (
                    <span
                      className={`size-2 rounded-full ${
                        business.autoReplyEnabled ? "bg-[#18a878]" : "bg-zinc-300"
                      }`}
                    />
                  )}
                </span>
              </button>
            </div>
            <form action="/api/auth/logout" method="post">
              <button
                className="flex h-full min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-white px-4 text-sm font-bold text-zinc-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087c5b]"
                type="submit"
              >
                <LogOut aria-hidden="true" size={17} />
                Log out
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-7xl space-y-5 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        <section className="grid gap-5 lg:grid-cols-[minmax(0,1.02fr)_minmax(370px,0.98fr)]">
          <div className="overflow-hidden rounded-3xl border border-zinc-200/90 bg-white shadow-sm shadow-zinc-950/[0.03]">
            <div className="flex items-start justify-between gap-3 border-b border-zinc-100 px-5 py-5 sm:px-6">
              <div>
                <div className="flex items-center gap-2 text-[#087c5b]">
                  <Settings2 aria-hidden="true" size={18} />
                  <span className="text-xs font-bold uppercase tracking-[0.14em]">Card editor</span>
                </div>
                <h2 className="mt-1.5 text-xl font-bold tracking-tight">Edit your WhatsApp message</h2>
                <p className="mt-1 text-sm text-zinc-500">Type in Marathi, English, or use emojis.</p>
              </div>
              {hasUnsavedChanges && (
                <span className="mt-1 shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">
                  Unsaved
                </span>
              )}
            </div>

            <div className="space-y-5 p-5 sm:p-6">
              <div>
                <div className="mb-2.5 flex flex-wrap items-center gap-1.5" aria-label="Message formatting toolbar">
                  <ToolbarButton
                    label="Bold"
                    onClick={() => insertFormatting("*", "Bold")}
                  >
                    <Bold aria-hidden="true" size={17} />
                  </ToolbarButton>
                  <ToolbarButton
                    label="Italic"
                    onClick={() => insertFormatting("_", "Italic")}
                  >
                    <Italic aria-hidden="true" size={17} />
                  </ToolbarButton>
                  <ToolbarButton
                    label="Strikethrough"
                    onClick={() => insertFormatting("~", "Strike")}
                  >
                    <Strikethrough aria-hidden="true" size={17} />
                  </ToolbarButton>
                  <span className="mx-0.5 h-6 w-px bg-zinc-200" />
                  {emojiOptions.map((emoji) => (
                    <button
                      aria-label={`Insert ${emoji}`}
                      className="grid size-10 place-items-center rounded-xl border border-zinc-200 bg-white text-lg transition hover:border-emerald-300 hover:bg-emerald-50 active:scale-95"
                      key={emoji}
                      onClick={() => insertAtCursor(emoji)}
                      type="button"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <textarea
                  aria-label="Digital card message"
                  className="min-h-72 w-full resize-y rounded-2xl border border-zinc-200 bg-[#fcfdfc] px-4 py-3.5 text-[15px] leading-6 text-zinc-800 outline-none transition placeholder:text-zinc-400 focus:border-[#18a878] focus:bg-white focus:ring-4 focus:ring-emerald-100 sm:min-h-80"
                  maxLength={4096}
                  onChange={(event) => setMessage(event.target.value)}
                  ref={textareaRef}
                  spellCheck="true"
                  value={message}
                />
                <div className="mt-1.5 flex justify-between text-xs text-zinc-400">
                  <span>WhatsApp formatting is supported</span>
                  <span>{message.length}/4096</span>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold text-zinc-800" htmlFor="cooldown">
                  Send frequency
                </label>
                <div className="relative">
                  <Clock3
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400"
                    size={18}
                  />
                  <select
                    className="h-12 w-full appearance-none rounded-xl border border-zinc-200 bg-white pl-11 pr-10 text-sm font-semibold text-zinc-700 outline-none transition focus:border-[#18a878] focus:ring-4 focus:ring-emerald-100"
                    id="cooldown"
                    onChange={(event) => setCooldownMinutes(Number(event.target.value))}
                    value={cooldownMinutes}
                  >
                    {cooldownOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400"
                    size={18}
                  />
                </div>
              </div>

              <button
                className="flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-[#087c5b] px-5 text-sm font-bold text-white shadow-sm shadow-emerald-900/20 transition hover:bg-[#066e51] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60"
                disabled={saving || !message.trim() || !hasUnsavedChanges}
                onClick={handleSave}
                type="button"
              >
                {saving ? (
                  <LoaderCircle aria-hidden="true" className="animate-spin" size={19} />
                ) : (
                  <Save aria-hidden="true" size={19} />
                )}
                {saving ? "Saving…" : "Save Card"}
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-zinc-200/90 bg-white shadow-sm shadow-zinc-950/[0.03]">
            <div className="border-b border-zinc-100 px-5 py-5 sm:px-6">
              <div className="flex items-center gap-2 text-[#087c5b]">
                <MessageCircle aria-hidden="true" size={18} />
                <span className="text-xs font-bold uppercase tracking-[0.14em]">Live preview</span>
              </div>
              <h2 className="mt-1.5 text-xl font-bold tracking-tight">How customers see it</h2>
            </div>

            <div className="whatsapp-wallpaper min-h-[470px] p-4 sm:min-h-[560px] sm:p-7">
              <div className="mx-auto max-w-md">
                <div className="mb-5 flex items-center gap-3 rounded-2xl bg-white/90 p-3 shadow-sm backdrop-blur-sm">
                  <div className="grid size-10 place-items-center rounded-full bg-[#087c5b] text-sm font-bold text-white">
                    WM
                  </div>
                  <div>
                    <p className="text-sm font-bold text-zinc-900">{business.name}</p>
                    <p className="text-xs text-zinc-500">Business account</p>
                  </div>
                </div>

                <div className="relative ml-auto w-[94%] rounded-2xl rounded-tr-sm bg-[#d9fdd3] px-4 pb-2.5 pt-3.5 text-[14px] leading-[1.48] text-[#18251e] shadow-sm">
                  <span className="absolute -right-1.5 top-0 size-3 skew-x-[35deg] bg-[#d9fdd3]" />
                  <div className="relative break-words whitespace-pre-wrap">
                    {message ? renderWhatsAppText(message) : <span className="text-zinc-500">Your card preview will appear here.</span>}
                  </div>
                  <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-zinc-500">
                    <span>now</span>
                    <span className="font-bold text-[#53a6d8]">✓✓</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-zinc-200/90 bg-white p-5 shadow-sm shadow-zinc-950/[0.03] sm:p-6">
          <div className="grid gap-5 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <div className="flex items-center gap-2 text-[#087c5b]">
                <FlaskConical aria-hidden="true" size={18} />
                <span className="text-xs font-bold uppercase tracking-[0.14em]">Quick test</span>
              </div>
              <h2 className="mt-1.5 text-xl font-bold tracking-tight">Simulate an incoming call</h2>
              <p className="mt-1 text-sm text-zinc-500">Use a phone number you can check on WhatsApp.</p>
            </div>
            <form className="grid gap-2.5 sm:grid-cols-[minmax(250px,1fr)_auto]" onSubmit={handleTest}>
              <label className="relative block">
                <span className="sr-only">Test phone number</span>
                <Phone
                  aria-hidden="true"
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400"
                  size={18}
                />
                <input
                  autoComplete="tel"
                  className="h-12 w-full rounded-xl border border-zinc-200 pl-11 pr-4 text-sm font-medium outline-none transition placeholder:font-normal placeholder:text-zinc-400 focus:border-[#18a878] focus:ring-4 focus:ring-emerald-100"
                  inputMode="tel"
                  onChange={(event) => setTestPhone(event.target.value)}
                  placeholder="e.g. 9876543210"
                  required
                  type="tel"
                  value={testPhone}
                />
              </label>
              <button
                className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#16231c] px-5 text-sm font-bold text-white transition hover:bg-black disabled:cursor-wait disabled:opacity-60"
                disabled={testing || !testPhone.trim()}
                type="submit"
              >
                {testing ? (
                  <LoaderCircle aria-hidden="true" className="animate-spin" size={18} />
                ) : (
                  <Send aria-hidden="true" size={18} />
                )}
                {testing ? "Simulating…" : "Simulate Incoming Call"}
              </button>
            </form>
          </div>

          {testResult && (
            <div
              className={`mt-4 flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm ${
                testResult.status === "SENT" || testResult.status === "DRY_RUN"
                  ? "bg-emerald-50 text-emerald-800"
                  : testResult.status === "SKIPPED_COOLDOWN" ||
                      testResult.status === "SKIPPED_DISABLED"
                    ? "bg-amber-50 text-amber-800"
                    : "bg-rose-50 text-rose-800"
              }`}
              role="status"
            >
              {testResult.status === "SENT" || testResult.status === "DRY_RUN" ? (
                <Check aria-hidden="true" className="mt-0.5 shrink-0" size={17} />
              ) : testResult.status === "SKIPPED_COOLDOWN" ||
                testResult.status === "SKIPPED_DISABLED" ? (
                <Clock3 aria-hidden="true" className="mt-0.5 shrink-0" size={17} />
              ) : (
                <X aria-hidden="true" className="mt-0.5 shrink-0" size={17} />
              )}
              <span>
                {testResult.message}
                {testResult.status && (
                  <span className="ml-2 font-bold">{statusLabels[testResult.status]}</span>
                )}
              </span>
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-3xl border border-zinc-200/90 bg-white shadow-sm shadow-zinc-950/[0.03]">
          <div className="flex items-center justify-between gap-4 border-b border-zinc-100 px-5 py-5 sm:px-6">
            <div>
              <h2 className="text-xl font-bold tracking-tight">Recent call activity</h2>
              <p className="mt-1 text-sm text-zinc-500">Latest incoming-call automation results</p>
            </div>
            <button
              aria-label="Refresh call activity"
              className="grid size-11 shrink-0 place-items-center rounded-xl border border-zinc-200 text-zinc-500 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#087c5b] disabled:cursor-wait disabled:opacity-50"
              disabled={logsLoading}
              onClick={() => {
                setLogsLoading(true);
                void loadLogs();
              }}
              type="button"
            >
              <RefreshCw aria-hidden="true" className={logsLoading ? "animate-spin" : ""} size={18} />
            </button>
          </div>

          <div className="hidden grid-cols-[1fr_1fr_auto] gap-4 border-b border-zinc-100 bg-zinc-50/70 px-6 py-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500 sm:grid">
            <span>Caller phone</span>
            <span>Date &amp; time</span>
            <span>Status</span>
          </div>
          <div className="divide-y divide-zinc-100">
            {logsLoading && logs.length === 0 ? (
              <div className="flex items-center justify-center gap-2 px-5 py-12 text-sm text-zinc-500">
                <LoaderCircle aria-hidden="true" className="animate-spin" size={18} />
                Loading activity…
              </div>
            ) : logs.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <Phone aria-hidden="true" className="mx-auto text-zinc-300" size={28} />
                <p className="mt-2 text-sm font-semibold text-zinc-600">No calls logged yet</p>
                <p className="mt-1 text-xs text-zinc-400">Run a quick test to see activity here.</p>
              </div>
            ) : (
              logs.slice(0, 10).map((log) => (
                <div
                  className="grid gap-2 px-5 py-4 sm:grid-cols-[1fr_1fr_auto] sm:items-center sm:gap-4 sm:px-6"
                  key={log.id}
                >
                  <div className="flex items-center justify-between gap-3 sm:block">
                    <span className="font-mono text-sm font-semibold text-zinc-800">+{log.callerPhone}</span>
                    <StatusBadge status={log.status} extraClass="sm:hidden" />
                  </div>
                  <time className="text-xs text-zinc-500 sm:text-sm" dateTime={log.createdAt}>
                    {formatDate(log.createdAt)}
                  </time>
                  <StatusBadge status={log.status} extraClass="hidden sm:inline-flex" />
                </div>
              ))
            )}
          </div>
        </section>

        <details className="group overflow-hidden rounded-2xl border border-zinc-200 bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-bold text-zinc-800 marker:content-none sm:px-6">
            <span className="flex items-center gap-2">
              <MapPin aria-hidden="true" className="text-[#087c5b]" size={17} />
              Setup Instructions for MacroDroid
            </span>
            <ChevronDown
              aria-hidden="true"
              className="text-zinc-400 transition-transform group-open:rotate-180"
              size={18}
            />
          </summary>
          <div className="space-y-4 border-t border-zinc-100 px-5 py-5 text-sm sm:px-6">
            <SetupCode label="Webhook URL" value="/api/webhook/call" />
            <SetupCode
              label="JSON payload"
              value={'{ "callerPhone": "{call_number}", "businessPhone": "8698480020" }'}
            />
            <SetupCode label="Header" value="x-webhook-secret: <your WEBHOOK_SECRET>" />
            <p className="text-xs leading-5 text-zinc-500">
              In MacroDroid, create an HTTP Request action using <strong>POST</strong>, set the content
              type to <strong>application/json</strong>, add the secret header above, and paste the
              payload.
            </p>
          </div>
        </details>
      </div>

      {toast && (
        <div
          className={`fixed bottom-5 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-2.5 rounded-2xl px-4 py-3.5 text-sm font-bold text-white shadow-xl sm:left-auto sm:right-6 sm:translate-x-0 ${
            toast.tone === "success" ? "bg-[#087c5b]" : "bg-rose-600"
          }`}
          role="status"
        >
          {toast.tone === "success" ? (
            <Check aria-hidden="true" size={18} />
          ) : (
            <X aria-hidden="true" size={18} />
          )}
          {toast.message}
        </div>
      )}
    </main>
  );
}

function ToolbarButton({
  children,
  label,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={label}
      className="grid size-10 place-items-center rounded-xl border border-zinc-200 bg-white text-zinc-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#087c5b] active:scale-95"
      onClick={onClick}
      title={label}
      type="button"
    >
      {children}
    </button>
  );
}

function StatusBadge({ status, extraClass = "" }: { status: CallStatus; extraClass?: string }) {
  return (
    <span
      className={`w-fit items-center rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-wide ring-1 ring-inset ${statusStyles[status]} ${extraClass}`}
    >
      {statusLabels[status]}
    </span>
  );
}

function SetupCode({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  async function copyValue() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div>
      <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-zinc-500">{label}</p>
      <div className="flex items-start gap-2 rounded-xl bg-[#f4f7f5] p-3">
        <code className="min-w-0 flex-1 break-all font-mono text-xs leading-5 text-zinc-700">{value}</code>
        <button
          aria-label={`Copy ${label}`}
          className="grid size-8 shrink-0 place-items-center rounded-lg bg-white text-zinc-500 shadow-sm transition hover:text-[#087c5b]"
          onClick={copyValue}
          type="button"
        >
          {copied ? <Check aria-hidden="true" size={15} /> : <Copy aria-hidden="true" size={15} />}
        </button>
      </div>
    </div>
  );
}

function renderWhatsAppText(text: string) {
  const lines = text.split("\n");
  return lines.map((line, lineIndex) => (
    <Fragment key={`${lineIndex}-${line}`}>
      {parseInlineFormatting(line)}
      {lineIndex < lines.length - 1 && <br />}
    </Fragment>
  ));
}

function parseInlineFormatting(line: string) {
  const parts = line.split(/(\*[^*]+\*|_[^_]+_|~[^~]+~)/g);
  return parts.map((part, index) => {
    if (part.length >= 3 && part.startsWith("*") && part.endsWith("*")) {
      return <strong key={index}>{part.slice(1, -1)}</strong>;
    }
    if (part.length >= 3 && part.startsWith("_") && part.endsWith("_")) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    if (part.length >= 3 && part.startsWith("~") && part.endsWith("~")) {
      return <s key={index}>{part.slice(1, -1)}</s>;
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function ensureAuthenticated(response: Response) {
  if (response.status !== 401) return;
  window.location.replace("/login");
  throw new Error("Your session expired. Please sign in again.");
}

function resultMessage(status: CallStatus) {
  switch (status) {
    case "SENT":
      return "Card sent successfully.";
    case "DRY_RUN":
      return "Simulation worked. WhatsApp credentials are not configured, so no real message was sent.";
    case "SKIPPED_COOLDOWN":
      return "The card was already sent to this number within the selected cooldown period.";
    case "SKIPPED_DISABLED":
      return "The call was logged, but auto-reply is switched off.";
    case "FAILED":
      return "WhatsApp could not send the card. Check the call activity and configuration.";
  }
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong";
}
