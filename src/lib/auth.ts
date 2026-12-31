import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getEnv } from "@/lib/env";

export const SESSION_COOKIE_NAME = "medical_dashboard_session";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

const SESSION_VERSION = "v1";
const MAX_TOKEN_LENGTH = 512;

/** Compares equal-length password digests to avoid length-dependent comparisons. */
export function dashboardPasswordMatches(candidate: string) {
  const expected = createHash("sha256").update(getEnv().DASHBOARD_PASSWORD).digest();
  const provided = createHash("sha256").update(candidate).digest();
  return timingSafeEqual(provided, expected);
}

function sign(payload: string) {
  return createHmac("sha256", getEnv().AUTH_SECRET).update(payload).digest();
}

export function createSessionToken(now = Date.now()) {
  const issuedAt = Math.floor(now / 1000);
  const expiresAt = issuedAt + SESSION_TTL_SECONDS;
  const nonce = randomBytes(16).toString("base64url");
  const payload = `${SESSION_VERSION}.${issuedAt}.${expiresAt}.${nonce}`;
  return `${payload}.${sign(payload).toString("base64url")}`;
}

export function verifySessionToken(token: string | undefined, now = Date.now()) {
  if (!token || token.length > MAX_TOKEN_LENGTH) return false;

  const parts = token.split(".");
  if (parts.length !== 5) return false;

  const [version, issuedRaw, expiresRaw, nonce, signatureRaw] = parts;
  const payload = parts.slice(0, 4).join(".");

  let providedSignature: Buffer;
  try {
    providedSignature = Buffer.from(signatureRaw, "base64url");
  } catch {
    return false;
  }

  const expectedSignature = sign(payload);
  if (
    providedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(providedSignature, expectedSignature)
  ) {
    return false;
  }

  const issuedAt = Number(issuedRaw);
  const expiresAt = Number(expiresRaw);
  const nowSeconds = Math.floor(now / 1000);

  return (
    version === SESSION_VERSION &&
    /^[A-Za-z0-9_-]{22}$/.test(nonce) &&
    Number.isSafeInteger(issuedAt) &&
    Number.isSafeInteger(expiresAt) &&
    issuedAt <= nowSeconds + 60 &&
    expiresAt > nowSeconds &&
    expiresAt - issuedAt === SESSION_TTL_SECONDS
  );
}

export async function hasValidDashboardSession() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function requireApiSession() {
  if (await hasValidDashboardSession()) return null;
  return Response.json({ error: "Authentication required" }, { status: 401 });
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}
