# AGENTS.md — `packages/api`

**Types-only re-export package.** Provides `@xicar/api` for the frontend.

## What it is

A thin package whose only job is to surface the tRPC `AppRouter` type from `@xicar/api-service` to `@xicar/app` without leaking backend runtime code into the frontend bundle.

```ts
// packages/api/src/index.ts
export type { AppRouter } from "@xicar/api-service/trpc/root";
```

The package's `package.json` declares the export as `types`-only:

```json
{
  "name": "@xicar/api",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "exports": { ".": { "types": "./src/index.ts" } }
}
```

There is no runtime entrypoint.

## How the frontend uses it

```ts
// apps/app/src/trpc/react.tsx
import { type AppRouter } from "@xicar/api";
export const api = createTRPCReact<AppRouter>();
```

That's the only import. Everything else — `createCaller`, `appRouter`, `createTRPCContext` — stays inside `services/api`.

## Adding more shared types

Add a type-only re-export to `packages/api/src/index.ts`:

```ts
export type { AppRouter } from "@xicar/api-service/trpc/root";
export type { Session } from "@xicar/api-service/auth";
```

Use `import type` in the source so the compiler elides any runtime concerns.

## Rules

- **No runtime code.** No values, no side effects, no JSX. If you need a runtime helper, put it in a different package.
- **No `dependencies` other than `@xicar/api-service`** (and the workspace requires the source from there).
- **Don't add `devDependencies`** you don't actually need for this package. `@types/node` is required because `services/api` source uses `process` / `Headers`; keep that.
- **The frontend never imports `@xicar/api-service` directly.** Always go through `@xicar/api`.
- **Don't import server-only modules from this package** to be consumed at runtime — they would pull in Drizzle, Better Auth, and the DB client into the frontend's type graph.
