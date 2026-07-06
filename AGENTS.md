# AGENTS.md — root

Practical guide for AI agents (and humans) working in this monorepo.

## Workspace map

| Path | Package | Purpose | Port |
|---|---|---|---|
| `apps/app/` | `@xicar/app` | Next.js 15 frontend (RSC + client) | 3000 |
| `services/api/` | `@xicar/api-service` | Hono + tRPC + Better Auth + Drizzle backend | 4000 |
| `packages/api/` | `@xicar/api` | Types-only re-export of `AppRouter` | — |

Dependencies:

```
@xicar/app   ──▶ @xicar/api   ──▶ @xicar/api-service
                  (types)
```

The frontend imports `AppRouter` from `@xicar/api` for tRPC typing only — no runtime code crosses the package boundary.

## Commands

All commands run from the repo root.

| Command | What it does |
|---|---|
| `pnpm install` | Install workspace dependencies |
| `pnpm dev` | Run `api` (`:4000`) and `app` (`:3000`) in parallel via Turborepo |
| `pnpm dev:api` | Run only the backend |
| `pnpm dev:app` | Run only the frontend |
| `pnpm build` | Build all workspaces |
| `pnpm typecheck` | Run `tsc --noEmit` across every workspace |
| `pnpm check` / `pnpm check:write` | Biome lint (with `--write` autofix) |
| `pnpm db:push` | Push Drizzle schema to SQLite (services/api) |
| `pnpm db:generate` / `db:migrate` / `db:studio` | Drizzle workflows |

## Conventions

- **TypeScript strict.** `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, ESM modules, `moduleResolution: Bundler`. Base options in `tsconfig.base.json`; every workspace extends it.
- **Biome** for formatting/linting. Config is at the root (`biome.jsonc`, `root: true`). Do not add per-package linters.
- **Path aliases.** `~/*` is local to each workspace (`./src/*`). **Never use `~/*` in `services/api/` source files** — that breaks type resolution when the file is consumed through `@xicar/api-service/...`. Use relative imports within `services/api/`.
- **No code comments** unless the user asks. Doc-comments for exported public APIs in `services/api` (e.g. `trpc.ts`) are fine because they were carried over from the original project; do not add new ones.
- **Env files.** Each workspace owns its own `.env` (not committed). See `apps/app/.env.example` and `services/api/.env.example`.

## Adding things

### New tRPC procedure
1. Edit or add a router in `services/api/src/trpc/routers/`.
2. Register it in `services/api/src/trpc/root.ts` (`appRouter`).
3. The frontend gets types automatically via the `@xicar/api` re-export — no rebuild step needed; restart `pnpm dev` to refresh TS.

### New page (frontend)
- Add a file under `apps/app/src/app/...`.
- If the page reads cookies (`headers()`) or calls the tRPC client from a server component, mark it `export const dynamic = "force-dynamic"` or wrap interaction in a client component.
- Use `import { api } from "~/trpc/react"` from client components and `import { api } from "~/trpc/server"` from server components.

### New database table
- Edit `services/api/src/db/schema.ts`. **Prefix the SQL table name with `xicar-t3_`** (the Drizzle config filters on this prefix).
- Run `pnpm db:push` (dev) or `pnpm db:generate && pnpm db:migrate` (prod).

### New workspace package
1. Create the dir under `apps/`, `services/`, or `packages/`.
2. Add a `package.json` with a unique name (e.g. `@xicar/foo`).
3. Reference other workspaces with `"<dep>": "workspace:*"`.
4. Add the package to `pnpm-workspace.yaml` (already covers all `*` globs).

## Watch-outs

- **GitHub OAuth callback URL** is `http://localhost:4000/api/auth/callback/github`. Update the GitHub OAuth App's callback setting to match — the frontend's port (3000) is no longer correct post-split.
- **Better Auth `baseURL`** (in `services/api/src/auth/config.ts`) and the `BETTER_AUTH_URL` env must agree. The `redirectURI` for providers is derived from `BETTER_AUTH_URL`.
- **`trustedOrigins`** in Better Auth config must include the frontend origin (`http://localhost:3000`) so post-login redirects aren't rejected.
- **Cookies** are scoped to the API origin by default. Cross-origin tRPC fetches from the app use `credentials: "include"` (set in `apps/app/src/trpc/{react,server}.ts`).
- **RSC tRPC calls are HTTP.** There is no in-process caller between the app and the API. Don't try to use `createCaller` or `createHydrationHelpers` — they won't work cross-package.
- **`packages/api` is types-only.** Do not add runtime dependencies or side-effect imports to it.
- **Do not reintroduce** `src/app/api/auth/...` or `src/app/api/trpc/...` route handlers — those concerns now live in `services/api`.
