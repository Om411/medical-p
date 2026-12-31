import { z } from "zod";
import { isSameOriginRequest, jsonError, readJson, validationError } from "@/lib/api";
import { requireApiSession } from "@/lib/auth";
import { processIncomingCall } from "@/lib/call-handler";

const testCallSchema = z.object({
  businessPhone: z.string().trim().min(1).optional(),
  callerPhone: z.string().trim().min(1, "callerPhone is required"),
});

export async function POST(request: Request) {
  const authError = await requireApiSession();
  if (authError) return authError;

  // Reject cross-site browser requests before doing any call-processing work.
  if (!isSameOriginRequest(request)) {
    return jsonError(403, "Cross-origin test calls are not allowed");
  }

  const body = await readJson(request);
  if (body === undefined || typeof body !== "object" || body === null) {
    return jsonError(400, "Request body must be a JSON object");
  }

  const parsed = testCallSchema.safeParse(body);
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
    },
    { status: result.ok ? 200 : 502 },
  );
}
