import "server-only";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { normalizePhone } from "@/lib/whatsapp";

/** Single-tenant default until businesses are selected per account. */
export const DEFAULT_BUSINESS_SLUG = "welfare-medicine-shoppe";
export const DEFAULT_BUSINESS_PHONE = "8698480020";

/** Fields exposed by the settings API. WhatsApp credentials are never returned. */
export const businessSettingsSelect = {
  id: true,
  slug: true,
  name: true,
  phone: true,
  cardMessage: true,
  cooldownMinutes: true,
  autoReplyEnabled: true,
  updatedAt: true,
} as const;

/**
 * Finds a business by phone, matching both the stored local form ("8698480020")
 * and the international form ("918698480020").
 */
export async function findBusinessByPhone(phone: string) {
  const normalized = normalizePhone(phone);
  if (!normalized) return null;
  const candidates = [normalized, `+${normalized}`];
  if (normalized.startsWith("91") && normalized.length === 12) {
    candidates.push(normalized.slice(2));
  }
  return prisma.business.findFirst({ where: { phone: { in: candidates } } });
}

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
