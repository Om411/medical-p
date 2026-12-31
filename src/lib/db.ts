import "server-only";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Picks the Prisma driver adapter from the DATABASE_URL scheme, so moving from
 * SQLite to PostgreSQL/Supabase only requires changing the schema provider and
 * the URL.
 */
function createAdapter(databaseUrl: string) {
  if (databaseUrl.startsWith("file:")) {
    return new PrismaBetterSqlite3({ url: databaseUrl });
  }
  if (/^postgres(ql)?:\/\//.test(databaseUrl)) {
    return new PrismaPg({ connectionString: databaseUrl });
  }
  throw new Error(
    "Unsupported DATABASE_URL: expected a 'file:' (SQLite) or 'postgresql://' URL.",
  );
}

export function createPrismaClient(databaseUrl = process.env.DATABASE_URL) {
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");
  }
  return new PrismaClient({
    adapter: createAdapter(databaseUrl),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

// Reuse one client across hot reloads in development.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
