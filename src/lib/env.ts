import "server-only";
import { z } from "zod";

/** Treats `VAR=""` in .env the same as an unset variable. */
const optionalString = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  DASHBOARD_PASSWORD: z.string().min(8, "DASHBOARD_PASSWORD must be at least 8 characters"),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
  /** When unset, the call webhook accepts unauthenticated requests. */
  WEBHOOK_SECRET: optionalString(
    z.string().min(16, "WEBHOOK_SECRET must be at least 16 characters"),
  ),
  WHATSAPP_PHONE_NUMBER_ID: optionalString(z.string()),
  WHATSAPP_ACCESS_TOKEN: optionalString(z.string()),
});

export type ServerEnv = z.infer<typeof envSchema>;

let cached: ServerEnv | undefined;

/** Validated server-side environment. Throws with a readable message if misconfigured. */
export function getEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}
