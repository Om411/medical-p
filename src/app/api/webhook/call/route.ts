import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { jsonError, readJson, validationError } from "@/lib/api";
import { processIncomingCall } from "@/lib/call-handler";
import { getEnv } from "@/lib/env";

const callEventSchema = z.object({
  businessPhone: z.string().trim().min(1).optional(),
  callerPhone: z.string().trim().min(1, "callerPhone is required"),
  secret: z.string().optional(),
});

/** Constant-time comparison; hashing first equalizes lengths. */
function secretMatches(provided: string | null | undefined, expected: string) {
  if (!provided) return false;
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const body = await readJson(request);
  if (body === undefined || typeof body !== "object" || body === null) {
    return jsonError(400, "Request body must be a JSON object");
  }

  // Authenticate before validating, so unauthenticated callers learn nothing
  // about the payload shape.
  const expectedSecret = getEnv().WEBHOOK_SECRET;
  if (expectedSecret) {
    const bodySecret = (body as { secret?: unknown }).secret;
    const provided =
      request.headers.get("x-webhook-secret") ??
      (typeof bodySecret === "string" ? bodySecret : null);
    if (!secretMatches(provided, expectedSecret)) {
      return jsonError(401, "Invalid or missing webhook secret");
    }
  }

  const parsed = callEventSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const result = await processIncomingCall(parsed.data);
  if (result.kind === "error") {
    return jsonError(result.code === "INVALID_CALLER" ? 400 : 404, result.error);
  }

  return Response.json(
    {
      ok: result.ok,
      status: result.status,
      messageId: result.messageId,
      log: result.log,
    },
    { status: result.ok ? 200 : 502 },
  );
}
