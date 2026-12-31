import type { NextRequest } from "next/server";
import { CallStatus } from "@/generated/prisma/client";
import { getSlugParam, jsonError, validationError } from "@/lib/api";
import { requireApiSession } from "@/lib/auth";
import { prisma } from "@/lib/db";

const LOG_LIMIT = 50;
/** India Standard Time is UTC+05:30 with no daylight saving. */
const IST_OFFSET_MS = (5 * 60 + 30) * 60_000;

/** Midnight today in India, as a UTC Date, independent of the server's timezone. */
function startOfTodayIST(now = new Date()) {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  ist.setUTCHours(0, 0, 0, 0);
  return new Date(ist.getTime() - IST_OFFSET_MS);
}

export async function GET(request: NextRequest) {
  const authError = await requireApiSession();
  if (authError) return authError;

  const slug = getSlugParam(request);
  if (!slug.success) return validationError(slug.error);

  const business = await prisma.business.findUnique({
    where: { slug: slug.data },
    select: { id: true, slug: true, name: true },
  });
  if (!business) return jsonError(404, `Business not found: ${slug.data}`);

  const todayStart = startOfTodayIST();
  const [logs, todayCounts] = await Promise.all([
    prisma.callLog.findMany({
      where: { businessId: business.id },
      orderBy: { createdAt: "desc" },
      take: LOG_LIMIT,
    }),
    prisma.callLog.groupBy({
      by: ["status"],
      where: { businessId: business.id, createdAt: { gte: todayStart } },
      _count: { _all: true },
    }),
  ]);

  const countFor = (status: CallStatus) =>
    todayCounts.find((row) => row.status === status)?._count._all ?? 0;

  return Response.json({
    business,
    summary: {
      // DRY_RUN counts as sent, matching the cooldown rule.
      sentToday: countFor(CallStatus.SENT) + countFor(CallStatus.DRY_RUN),
      skippedCooldown: countFor(CallStatus.SKIPPED_COOLDOWN),
      failedToday: countFor(CallStatus.FAILED),
      since: todayStart.toISOString(),
    },
    logs,
  });
}
