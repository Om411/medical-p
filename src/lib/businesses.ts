import "server-only";
import { connection } from "next/server";
import { prisma } from "@/lib/db";

/** Lists businesses for the dashboard. Runs per request, never at prerender time. */
export async function listBusinesses() {
  await connection();
  return prisma.business.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      slug: true,
      name: true,
      phone: true,
      cardMessage: true,
      cooldownMinutes: true,
      autoReplyEnabled: true,
      _count: { select: { callLogs: true } },
    },
  });
}
