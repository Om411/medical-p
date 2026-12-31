import type { NextRequest } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { getSlugParam, isSameOriginRequest, jsonError, readJson, validationError } from "@/lib/api";
import { requireApiSession } from "@/lib/auth";
import { businessSettingsSelect } from "@/lib/businesses";
import { prisma } from "@/lib/db";
import { WHATSAPP_TEXT_MAX_LENGTH } from "@/lib/whatsapp";

const MAX_COOLDOWN_MINUTES = 60 * 24 * 365;

const updateBusinessSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(120),
    phone: z
      .string()
      .transform((value) => value.replace(/[\s\-().]/g, ""))
      .pipe(z.string().regex(/^\+?\d{10,15}$/, "Phone must be 10-15 digits")),
    cardMessage: z.string().trim().min(1).max(WHATSAPP_TEXT_MAX_LENGTH),
    cooldownMinutes: z.int().min(0).max(MAX_COOLDOWN_MINUTES),
    autoReplyEnabled: z.boolean(),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, "Provide at least one field to update");

export async function GET(request: NextRequest) {
  const authError = await requireApiSession();
  if (authError) return authError;

  const slug = getSlugParam(request);
  if (!slug.success) return validationError(slug.error);

  const business = await prisma.business.findUnique({
    where: { slug: slug.data },
    select: businessSettingsSelect,
  });
  if (!business) return jsonError(404, `Business not found: ${slug.data}`);
  return Response.json({ business });
}

export async function PATCH(request: NextRequest) {
  const authError = await requireApiSession();
  if (authError) return authError;
  if (!isSameOriginRequest(request)) {
    return jsonError(403, "Cross-origin updates are not allowed");
  }

  const slug = getSlugParam(request);
  if (!slug.success) return validationError(slug.error);

  const body = await readJson(request);
  if (body === undefined) return jsonError(400, "Request body must be valid JSON");
  const parsed = updateBusinessSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    const business = await prisma.business.update({
      where: { slug: slug.data },
      data: parsed.data,
      select: businessSettingsSelect,
    });
    return Response.json({ business });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") return jsonError(404, `Business not found: ${slug.data}`);
      if (error.code === "P2002") {
        return jsonError(409, "Another business already uses this phone number");
      }
    }
    throw error;
  }
}
