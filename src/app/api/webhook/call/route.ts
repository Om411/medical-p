import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { CallStatus } from "@/generated/prisma/client";
import { jsonError, readJson, validationError } from "@/lib/api";
import { DEFAULT_BUSINESS_PHONE, findBusinessByPhone } from "@/lib/businesses";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { normalizePhone, sendWhatsAppText } from "@/lib/whatsapp";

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
  const { businessPhone = DEFAULT_BUSINESS_PHONE, callerPhone } = parsed.data;

  const caller = normalizePhone(callerPhone);
  if (!caller) return jsonError(400, `Invalid callerPhone: ${callerPhone}`);

  const business = await findBusinessByPhone(businessPhone);
  if (!business) return jsonError(404, `No business registered for phone ${businessPhone}`);

  const logCall = (data: {
    status: CallStatus;
    messageSent?: string;
    errorReason?: string;
  }) => prisma.callLog.create({ data: { businessId: business.id, callerPhone: caller, ...data } });

  if (!business.autoReplyEnabled) {
    const log = await logCall({
      status: CallStatus.SKIPPED_DISABLED,
      errorReason: "Auto-reply is disabled for this business",
    });
    return Response.json({ ok: true, status: log.status, log });
  }

  if (business.cooldownMinutes > 0) {
    const since = new Date(Date.now() - business.cooldownMinutes * 60_000);
    const recent = await prisma.callLog.findFirst({
      where: {
        businessId: business.id,
        callerPhone: caller,
        status: { in: [CallStatus.SENT, CallStatus.DRY_RUN] },
        createdAt: { gte: since },
      },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });
    if (recent) {
      const log = await logCall({
        status: CallStatus.SKIPPED_COOLDOWN,
        errorReason: `Card already sent at ${recent.createdAt.toISOString()} (cooldown ${business.cooldownMinutes} min)`,
      });
      return Response.json({ ok: true, status: log.status, log });
    }
  }

  const result = await sendWhatsAppText(caller, business.cardMessage, {
    phoneNumberId: business.whatsappPhoneNumberId,
    accessToken: business.whatsappAccessToken,
  });

  const log = await logCall(
    result.ok
      ? { status: CallStatus[result.mode], messageSent: business.cardMessage }
      : { status: CallStatus.FAILED, errorReason: result.error },
  );

  return Response.json(
    {
      ok: result.ok,
      status: log.status,
      messageId: result.ok && result.mode === "SENT" ? result.messageId : undefined,
      log,
    },
    { status: result.ok ? 200 : 502 },
  );
}
