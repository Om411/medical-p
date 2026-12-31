import { NextResponse } from "next/server";
import { isSameOriginRequest, jsonError } from "@/lib/api";
import {
  createSessionToken,
  dashboardPasswordMatches,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "@/lib/auth";

const MAX_PASSWORD_LENGTH = 256;

function loginRedirect(request: Request, error = false) {
  const url = new URL("/login", request.url);
  if (error) url.searchParams.set("error", "1");
  const response = NextResponse.redirect(url, 303);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return jsonError(403, "Cross-origin login is not allowed");
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return loginRedirect(request, true);
  }

  const password = formData.get("password");
  if (
    typeof password !== "string" ||
    password.length === 0 ||
    password.length > MAX_PASSWORD_LENGTH ||
    !dashboardPasswordMatches(password)
  ) {
    return loginRedirect(request, true);
  }

  const response = NextResponse.redirect(new URL("/", request.url), 303);
  response.cookies.set(SESSION_COOKIE_NAME, createSessionToken(), sessionCookieOptions());
  response.headers.set("Cache-Control", "no-store");
  return response;
}
