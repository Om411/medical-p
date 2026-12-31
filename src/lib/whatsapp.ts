import "server-only";
import { getEnv } from "@/lib/env";

const GRAPH_API_VERSION = "v21.0";
const REQUEST_TIMEOUT_MS = 10_000;
/** WhatsApp Cloud API limit for a text message body. */
export const WHATSAPP_TEXT_MAX_LENGTH = 4096;

export type WhatsAppConfig = {
  phoneNumberId?: string | null;
  accessToken?: string | null;
};

export type SendWhatsAppResult =
  | { ok: true; mode: "SENT"; to: string; messageId?: string }
  | { ok: true; mode: "DRY_RUN"; to: string }
  | { ok: false; mode: "FAILED"; to: string | null; error: string };

/**
 * Normalizes a phone number to WhatsApp's international digits-only format.
 * Strips spaces, dashes, brackets and "+"; drops an Indian trunk "0" prefix;
 * prepends "91" to 10-digit (Indian) numbers. Returns null if the result is not
 * a plausible E.164 number (10-15 digits).
 */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  return /^[1-9]\d{9,14}$/.test(digits) ? digits : null;
}

/**
 * Sends a WhatsApp text message through the Meta Cloud API.
 *
 * Credentials come from `config` (per-business) and fall back to the
 * WHATSAPP_* env vars. Without credentials it returns a DRY_RUN result instead
 * of throwing, so the dashboard and webhook can be tested locally. It never
 * throws: network and API errors are returned as `{ ok: false }`.
 */
export async function sendWhatsAppText(
  to: string,
  body: string,
  config?: WhatsAppConfig,
): Promise<SendWhatsAppResult> {
  const recipient = normalizePhone(to);
  if (!recipient) {
    return { ok: false, mode: "FAILED", to: null, error: `Invalid phone number: ${to}` };
  }
  if (!body.trim()) {
    return { ok: false, mode: "FAILED", to: recipient, error: "Message body is empty" };
  }
  if (body.length > WHATSAPP_TEXT_MAX_LENGTH) {
    return {
      ok: false,
      mode: "FAILED",
      to: recipient,
      error: `Message body exceeds ${WHATSAPP_TEXT_MAX_LENGTH} characters`,
    };
  }

  const env = getEnv();
  const phoneNumberId = config?.phoneNumberId || env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = config?.accessToken || env.WHATSAPP_ACCESS_TOKEN;
  if (!phoneNumberId || !accessToken) {
    return { ok: true, mode: "DRY_RUN", to: recipient };
  }

  const url = `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(phoneNumberId)}/messages`;
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "text",
        text: { preview_url: false, body },
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });

    const data = (await response.json().catch(() => null)) as GraphResponse | null;
    if (!response.ok) {
      const apiError = data?.error;
      const detail = apiError
        ? `${apiError.message ?? "Unknown error"} (code ${apiError.code ?? "?"})`
        : `HTTP ${response.status}`;
      return { ok: false, mode: "FAILED", to: recipient, error: `WhatsApp API error: ${detail}` };
    }
    return { ok: true, mode: "SENT", to: recipient, messageId: data?.messages?.[0]?.id };
  } catch (error) {
    const message =
      error instanceof Error && error.name === "TimeoutError"
        ? `WhatsApp API timed out after ${REQUEST_TIMEOUT_MS}ms`
        : `WhatsApp API request failed: ${error instanceof Error ? error.message : String(error)}`;
    return { ok: false, mode: "FAILED", to: recipient, error: message };
  }
}

type GraphResponse = {
  messages?: { id?: string }[];
  error?: { message?: string; code?: number };
};
