# AGENTS.md — `services/api`

Backend workspace. Hono + tRPC v11 + Better Auth + Drizzle ORM (libSQL / SQLite).

Runs on **port 4000** (`PORT` env, default `4000`).

## File map

```
src/
├── index.ts                    # Hono entry. Mounts /api/health, /api/auth/*, /api/trpc/*
├── env.ts                      # @t3-oss/env-core (server-only, csv-typed CORS/TRUSTED_ORIGINS)
├── auth/
│   ├── config.ts               # betterAuth() — drizzleAdapter, Google provider, trustedOrigins
│   └── index.ts                # re-export of `auth` and `Session` type
├── db/
│   ├── index.ts                # libSQL client + drizzle (HMR-safe singleton)
│   └── schema.ts               # posts + Better Auth tables (all prefixed xicar-t3_*)
└── trpc/
    ├── trpc.ts                 # initTRPC, context, publicProcedure, protectedProcedure
    ├── root.ts                 # appRouter — DO NOT add runtime code; types are re-exported
    └── routers/
        ├── post.ts
        └── example.ts
```

```
drizzle.config.ts               # schema path, dialect, tablesFilter ["xicar-t3_*"]
.env.example                    # copy → .env; see "Environment" below
```

## Conventions

- **Path alias.** `~/*` works locally but is **not safe across package boundaries**. Files re-exported via `packages/api` (e.g. `src/trpc/root.ts`) must use **relative imports** so they compile from any consumer's tsconfig.
- **No code comments** unless the user asks. Existing doc-comments in `src/trpc/trpc.ts` were carried over from the original project; don't add more.
- **Type exports for the frontend** go through `src/trpc/root.ts`. Add the new router to `appRouter` and re-export its types as needed.

## Adding things

### A new tRPC procedure
1. Create or edit a router in `src/trpc/routers/`.
2. Register it on `appRouter` in `src/trpc/root.ts`.
3. The frontend picks it up automatically via `@xicar/api`.

```ts
// src/trpc/routers/todo.ts
import { z } from "zod";
import { createTRPCRouter, publicProcedure } from "../trpc";

export const todoRouter = createTRPCRouter({
  list: publicProcedure.query(() => /* ... */),
  add: publicProcedure
    .input(z.object({ title: z.string().min(1) }))
    .mutation(({ ctx, input }) => /* ctx.db.insert(...) */),
});
```

```ts
// src/trpc/root.ts
import { todoRouter } from "./routers/todo";

export const appRouter = createTRPCRouter({
  post: postRouter,
  example: exampleRouter,
  todo: todoRouter,   // <-- add
});
```

### A new database table
1. Add a `sqliteTable("xicar-t3_<name>", ...)` to `src/db/schema.ts`.
2. **Table names must start with `xicar-t3_`** — `drizzle.config.ts` filters on this prefix.
3. Run `pnpm db:push` (dev) or `pnpm db:generate && pnpm db:migrate` (prod).
4. If the table needs relations, add them next to the table with `relations()`.

### A new auth provider
1. Add the provider block to `socialProviders` in `src/auth/config.ts`.
2. Add the client ID / secret to `services/api/.env`.
3. Update `trustedOrigins` env if the post-callback URL host changes.

## Environment

Validated by `@t3-oss/env-core` in `src/env.ts`. The app **will not boot** with missing values. CSVs (`CORS_ORIGINS`, `TRUSTED_ORIGINS`) are comma-separated.

| Var | Purpose |
|---|---|
| `DATABASE_URL` | libSQL/SQLite connection (e.g. `file:./db.sqlite`) |
| `BETTER_AUTH_SECRET` | ≥ 32 chars. Generate with `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | Public URL of this service (e.g. `http://localhost:4000`). Used as `baseURL` and as the prefix for OAuth `redirectURI`. |
| `BETTER_AUTH_GOOGLE_CLIENT_ID` / `_SECRET` | Google OAuth credentials |
| `TRUSTED_ORIGINS` | CSV. Frontend origins allowed to follow post-auth redirects. Must include the app origin. |
| `CORS_ORIGINS` | CSV. Origins allowed by Hono CORS. Should match `TRUSTED_ORIGINS` for the local app. |
| `PORT` | Listen port (default `4000`) |
| `NODE_ENV` | `development` / `test` / `production` |

## Gotchas

- **Google OAuth callback URL** is `${BETTER_AUTH_URL}/api/auth/callback/google` (e.g. `http://localhost:4000/api/auth/callback/google`). Update your Google OAuth Client — the previous `:3000` callback is wrong.
- **CORS preflight** is handled by `cors()` middleware mounted on `"*"`. If you add new headers from the client (e.g. custom auth), add them to `allowHeaders`.
- **Cookies** are set by Better Auth on the API's origin. The frontend must use `credentials: "include"` on every fetch — already configured in `apps/app/src/trpc/{react,server}.ts`.
- **Drizzle in dev** uses a global-singleton client to survive HMR (`globalThis.client` trick in `src/db/index.ts`). Don't remove that.
- **No Next.js imports** in this workspace. Anything that pulls in `next/headers` or `next/server` will break the Node.js service.
- **HMR** uses `tsx watch`. Restart with `pkill -f 'tsx watch' && pnpm --filter @xicar/api-service dev` if env changes don't reload.
