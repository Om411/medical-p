# Post-Call WhatsApp Digital Card

Next.js (App Router, TypeScript, Tailwind CSS) app that sends a business's WhatsApp digital card to callers after a phone call.

## Stack

- Next.js 16 (App Router, Cache Components) + Tailwind CSS 4
- Prisma ORM 7 with PostgreSQL via the `pg` driver adapter
- Zod for environment validation

## Getting started

```bash
npm install                # also runs `prisma generate`
cp .env.example .env       # then set database, webhook, dashboard, and WhatsApp values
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

## PostgreSQL / Vercel setup

1. Set `DATABASE_URL` in `.env` to your Supabase, Neon, or other PostgreSQL connection string.
2. Generate and apply the initial migration with `npm run db:migrate -- --name init`.
3. Seed the business with `npm run db:seed`.
4. Set the same runtime `DATABASE_URL` in Vercel before deploying.

Use a direct PostgreSQL connection for migration commands when your provider offers separate direct and pooled URLs. Use its serverless/pooler URL for the deployed app.

## Dashboard authentication

Set `DASHBOARD_PASSWORD` to a strong shop password and generate a separate `AUTH_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Set both values in Vercel without a `NEXT_PUBLIC_` prefix. Before public launch, configure a Vercel Firewall rate-limit rule for `POST /api/auth/login`; constant-time comparison protects the password comparison itself but does not stop online guessing.

## Notes

- Prisma is pinned to v7. Prisma 8 (released Dec 2026) is a rewrite with a different schema format and migration system.
- `CallLog` has an index on `(businessId, callerPhone, createdAt)` for the per-caller cooldown check.
- `whatsappPhoneNumberId` / `whatsappAccessToken` on `Business` override the global `WHATSAPP_*` env vars. They are stored in plain text, so encrypt them at rest before production use.
