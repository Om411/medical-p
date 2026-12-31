import "server-only";
import { CallStatus, type CallLog } from "@/generated/prisma/client";
import { DEFAULT_BUSINESS_PHONE, findBusinessByPhone } from "@/lib/businesses";
import { prisma } from "@/lib/db";
import { normalizePhone, sendWhatsAppText } from "@/lib/whatsapp";

export type ProcessIncomingCallResult =
  | {
      kind: "error";
      code: "INVALID_CALLER" | "BUSINESS_NOT_FOUND";
      error: string;
    }
  | {
      kind: "processed";
      ok: boolean;
      status: CallStatus;
      messageId?: string;
      log: CallLog;
    };

/** Processes an incoming call independently of any HTTP transport or authentication. */
export async function processIncomingCall({
  callerPhone,
  businessPhone = DEFAULT_BUSINESS_PHONE,
}: {
  callerPhone: string;
  businessPhone?: string;
}): Promise<ProcessIncomingCallResult> {
  const caller = normalizePhone(callerPhone);
  if (!caller) {
    return {
      kind: "error",
      code: "INVALID_CALLER",
      error: `Invalid callerPhone: ${callerPhone}`,
    };
  }

  const business = await findBusinessByPhone(businessPhone);
  if (!business) {
    return {
      kind: "error",
      code: "BUSINESS_NOT_FOUND",
      error: `No business registered for phone ${businessPhone}`,
    };
  }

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
    return { kind: "processed", ok: true, status: log.status, log };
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
      return { kind: "processed", ok: true, status: log.status, log };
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

  return {
    kind: "processed",
    ok: result.ok,
    status: log.status,
    messageId: result.ok && result.mode === "SENT" ? result.messageId : undefined,
    log,
  };
}
