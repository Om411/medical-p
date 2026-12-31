# Post-Call WhatsApp Digital Card

Next.js (App Router, TypeScript, Tailwind CSS) app that sends a business's WhatsApp digital card to callers after a phone call.

## Stack

- Next.js 16 (App Router, Cache Components) + Tailwind CSS 4
- Prisma ORM 7 with driver adapters: SQLite (`better-sqlite3`) for local dev, PostgreSQL (`pg`) for production
- Zod for environment validation

## Getting started

```bash
npm install                # also runs `prisma generate`
cp .env.example .env       # then set WEBHOOK_SECRET (16+ chars)
npm run db:migrate         # create/apply migrations
npm run db:seed            # seed "Welfare Medicine Shoppe"
npm run dev
```

## Scripts

| Script               | Purpose                                         |
| -------------------- | ----------------------------------------------- |
| `npm run db:migrate` | Create and apply a migration (dev)              |
| `npm run db:deploy`  | Apply pending migrations (production/CI)        |
| `npm run db:seed`    | Run `prisma/seed.ts` (idempotent)               |
| `npm run db:studio`  | Browse data in Prisma Studio                    |
| `npm run db:reset`   | Drop, re-migrate and re-seed the dev database   |
| `npm run typecheck`  | Generate route types and run `tsc`              |

## Project layout

```
prisma/
  schema.prisma       Business, CallLog, CallStatus enum
  migrations/         SQL migrations (provider-specific)
  seed.ts             Seeds Welfare Medicine Shoppe
prisma.config.ts      Prisma CLI config (schema, migrations, seed, DATABASE_URL)
src/
  app/                Routes (App Router)
  lib/db.ts           PrismaClient singleton; picks the driver adapter from DATABASE_URL
  lib/env.ts          Validated server env
  lib/businesses.ts   Data access for businesses
  generated/prisma/   Generated Prisma Client (git-ignored)
```

## Switching to PostgreSQL / Supabase

1. In `prisma/schema.prisma`, set `provider = "postgresql"`.
2. Set `DATABASE_URL="postgresql://..."` in `.env`. For Supabase, use the pooled connection string for the app.
3. Migrations are provider-specific. Delete `prisma/migrations/` and run `npm run db:migrate -- --name init`, then `npm run db:seed`.

No code changes are needed: `src/lib/db.ts` uses `@prisma/adapter-pg` for `postgres://` and `postgresql://` URLs and `@prisma/adapter-better-sqlite3` for `file:` URLs.

## Notes

- Prisma is pinned to v7. Prisma 8 (released Dec 2026) is a rewrite with a different schema format and migration system.
- `CallLog` has an index on `(businessId, callerPhone, createdAt)` for the per-caller cooldown check.
- `whatsappPhoneNumberId` / `whatsappAccessToken` on `Business` override the global `WHATSAPP_*` env vars. They are stored in plain text, so encrypt them at rest before production use.
