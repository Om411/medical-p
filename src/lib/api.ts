import "server-only";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { DEFAULT_BUSINESS_SLUG } from "@/lib/businesses";

export function jsonError(status: number, error: string, details?: unknown) {
  return Response.json(details === undefined ? { error } : { error, details }, { status });
}

export function validationError(error: z.ZodError) {
  return jsonError(400, "Invalid request", z.flattenError(error));
}

/** Returns true only for browser requests originating from this application. */
export function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

/** Parses a JSON request body; returns `undefined` if it is missing or malformed. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid slug")
  .max(100);

/** Reads `?slug=`, defaulting to the single-tenant business. */
export function getSlugParam(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("slug");
  return raw === null || raw.trim() === ""
    ? ({ success: true, data: DEFAULT_BUSINESS_SLUG } as const)
    : slugSchema.safeParse(raw);
}
