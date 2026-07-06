# Architecture

This document is split by Diátaxis purpose:

- **Reference** (this section) — concrete facts: ports, files, env vars, tech stack.
- **Explanation** (below) — the *why*: tradeoffs, request lifecycle, auth flow across origins.

For a quick start, see the [README](../README.md). For agent-oriented task recipes, see the [`AGENTS.md`](../AGENTS.md) files.

---

## Reference

### Tech stack

| Layer | Choice |
|---|---|
| Package manager | pnpm 11 with workspaces |
| Task runner | Turborepo 2 |
| Linter / formatter | Biome 2 (root config, `root: true`) |
| Frontend | Next.js 15 (App Router), React 19, Tailwind 4 |
| Backend | Hono 4 on Node (`@hono/node-server`) |
| RPC | tRPC 11 (`httpBatchLink` + `httpBatchLink` adapter via `fetchRequestHandler`) |
| Auth | Better Auth 1.x with `drizzleAdapter` |
| Database | Drizzle ORM on libSQL/SQLite (`@libsql/client`) |
| Language | TypeScript 5 (ESM, `verbatimModuleSyntax`, `noUncheckedIndexedAccess`) |

### Ports and origins

| Service | Port | Public origin |
|---|---|---|
| `apps/app` (Next.js) | 3000 | `http://localhost:3000` |
| `services/api` (Hono) | 4000 | `http://localhost:4000` |

### Workspace dependency graph

```
@xicar/app   ──▶ @xicar/api   ──▶ @xicar/api-service
                  (types)
```

- `@xicar/app` depends on `@xicar/api` and on `@trpc/*`, `better-auth` (for the React client), etc.
- `@xicar/api` depends on `@xicar/api-service` (workspace) and re-exports the `AppRouter` type only.
- `@xicar/api-service` has no workspace dependencies. It owns: Hono, Drizzle, Better Auth, tRPC.

### HTTP routes (services/api)

| Method | Path | Handler |
|---|---|---|
| GET | `/api/health` | Hono — `{ ok: true, service: "@xicar/api-service" }` |
| ANY | `/api/auth/*` | Better Auth handler |
| ANY | `/api/trpc/*` | tRPC `fetchRequestHandler` |

The frontend's `httpBatchLink` URLs are `${NEXT_PUBLIC_API_URL}/api/trpc` and `${NEXT_PUBLIC_API_URL}/api/auth/...`.

### Environment variables

#### `apps/app/.env`

| Var | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | yes | Origin of the API server. Public (inlined into client bundle). |

#### `services/api/.env`

| Var | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | libSQL connection (e.g. `file:./db.sqlite`) |
| `BETTER_AUTH_SECRET` | yes | ≥ 32 chars. Secret used by Better Auth. |
| `BETTER_AUTH_URL` | yes | Public origin of this service. Used as `baseURL` and as the prefix for OAuth `redirectURI`. |
| `BETTER_AUTH_GITHUB_CLIENT_ID` | yes | GitHub OAuth client ID |
| `BETTER_AUTH_GITHUB_CLIENT_SECRET` | yes | GitHub OAuth client secret |
| `TRUSTED_ORIGINS` | yes (CSV) | Frontend origins allowed to follow post-auth redirects |
| `CORS_ORIGINS` | yes (CSV) | Origins allowed by Hono CORS middleware |
| `PORT` | no | Listen port (default `4000`) |
| `NODE_ENV` | no | `development` / `test` / `production` |

CSVs are comma-separated; whitespace is trimmed. Validation lives in `services/api/src/env.ts` via `@t3-oss/env-core`.

### Database tables

All Drizzle tables live in `services/api/src/db/schema.ts` and are prefixed `xicar-t3_` (enforced by `tablesFilter` in `drizzle.config.ts`):

- `xicar-t3_user` — Better Auth user
- `xicar-t3_account` — Better Auth linked accounts
- `xicar-t3_session` — Better Auth sessions
- `xicar-t3_verification` — Better Auth verification tokens
- `xicar-t3_post` — app-owned demo data

### Key files

| Concern | File |
|---|---|
| Hono entrypoint | `services/api/src/index.ts` |
| Better Auth config | `services/api/src/auth/config.ts` |
| tRPC init / context / procedures | `services/api/src/trpc/trpc.ts` |
| tRPC appRouter | `services/api/src/trpc/root.ts` |
| Drizzle schema | `services/api/src/db/schema.ts` |
| Drizzle config | `services/api/drizzle.config.ts` |
| AppRouter re-export | `packages/api/src/index.ts` |
| Next.js root layout | `apps/app/src/app/layout.tsx` |
| Next.js home page | `apps/app/src/app/page.tsx` |
| tRPC React provider (client) | `apps/app/src/trpc/react.tsx` |
| tRPC client (RSC) | `apps/app/src/trpc/server.ts` |
| Better Auth React client | `apps/app/src/lib/auth-client.ts` |
| Server session helper (RSC) | `apps/app/src/lib/get-server-session.ts` |

---

## Explanation

### Why split the original T3 app?

The single Next.js app handled three responsibilities in one process: UI rendering, tRPC serving, and Better Auth request handling. That works at small scale, but it couples deploys, prevents reusing the API from non-Next clients, and makes it easy to accidentally pull server code into client bundles. Splitting into two services:

- Lets the API scale and deploy independently of the UI.
- Enforces a real network boundary between the two: no in-process `createCaller` shortcuts that can leak auth bypasses.
- Sets up the codebase for additional clients (mobile, admin dashboard) without code duplication.

### Why a `services/` and `packages/` split?

- `services/api` is a long-running process with state (DB connection, env).
- `packages/api` is just types — no runtime, no DB, no Node-only APIs at the import boundary. Keeping it types-only prevents accidental coupling of the frontend to backend runtime.

### Why pnpm + Turborepo?

- pnpm workspaces are first-class and cheap; pnpm-lock.yaml captures the entire dep graph.
- Turborepo adds task running, parallelism, and caching (`turbo run dev` runs both apps in parallel; `turbo run typecheck` fans out and caches results). The setup is small enough that the added complexity is worth it once you have more than one workspace.

### Request lifecycle

**Browser → API (tRPC query from a client component):**

1. The component calls `api.post.getLatest.useSuspenseQuery()`.
2. The tRPC client (in `apps/app/src/trpc/react.tsx`) sends an HTTP request to `${NEXT_PUBLIC_API_URL}/api/trpc/post.getLatest?...`.
3. Hono matches `app.on(["GET","POST"], "/api/trpc/*", ...)` and forwards to `fetchRequestHandler`.
4. The handler creates a tRPC context (`createTRPCContext`) which calls `auth.api.getSession({ headers })` to resolve the session cookie.
5. The procedure runs against the `db` from the context.
6. The result is serialized with `superjson` and returned.

**RSC → API (server component tRPC call):**

1. The server component does `await api.post.hello.query(...)` against the `api` from `~/trpc/server`.
2. That client uses `httpBatchLink` and `fetch()` with `credentials: "include"` and the forwarded `Cookie` header.
3. Same downstream path as above.

**OAuth round-trip (GitHub):**

1. User clicks *Sign in with GitHub* → `authClient.signIn.social({ provider: "github", callbackURL: "/" })` (client component in `apps/app/src/app/_components/auth-buttons.tsx`).
2. `authClient` POSTs to `${NEXT_PUBLIC_API_URL}/api/auth/sign-in/social` (Better Auth).
3. Better Auth responds with a `url` pointing to GitHub. The browser follows that URL.
4. GitHub authenticates and redirects back to `${BETTER_AUTH_URL}/api/auth/callback/github` (handled by `services/api`).
5. Better Auth creates a session, sets a cookie scoped to `BETTER_AUTH_URL`, and redirects to `callbackURL` (e.g. `/`).
6. The redirect lands on the frontend. The session cookie is sent to the API on subsequent tRPC calls; `getServerSession` (RSC) or `authClient.getSession` (client) resolves the user.

### Cross-origin considerations

- The API and the app live on different origins in dev (`localhost:3000` vs `localhost:4000`). Hono's CORS middleware allows the app's origin; the tRPC client uses `credentials: "include"` so the session cookie travels.
- Better Auth has its own `trustedOrigins` list to allow post-auth redirects back to the frontend. This must be kept in sync with the app's origin.
- `BETTER_AUTH_URL` (server) and `NEXT_PUBLIC_API_URL` (client) **must agree** about the API's origin. The former is used to compute OAuth `redirectURI`; the latter is used by the client to find the API. If they disagree, auth breaks in subtle ways.

### Why types-only `@xicar/api`?

If the frontend imported the tRPC router from `@xicar/api-service` directly, its type graph would include the DB schema, Better Auth, Drizzle, Hono, and `process` references. That's noisy for the editor and slow to typecheck. By re-exporting only the `AppRouter` type:

- The frontend's TypeScript program only sees the tRPC surface.
- Type errors in the backend don't surface inside the frontend.
- The package boundary enforces the no-runtime leak rule at the type level: importing the package as a value gives nothing.

The cost: a separate workspace package and one extra indirection in the imports.
