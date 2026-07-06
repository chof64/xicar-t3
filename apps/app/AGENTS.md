# AGENTS.md — `apps/app`

Frontend workspace. Next.js 15 App Router + React 19 + tRPC client + Better Auth React client.

Runs on **port 3000** and talks to the backend at `http://localhost:4000` via `NEXT_PUBLIC_API_URL`.

## File map

```
src/
├── app/
│   ├── layout.tsx              # Root layout, mounts <TRPCReactProvider>
│   ├── page.tsx                # Home (server component, dynamic)
│   ├── _components/
│   │   ├── auth-buttons.tsx    # Client component: sign-in / sign-out
│   │   └── post.tsx            # Client component: latest post + create
│   └── globals.css             # (Tailwind) — kept under src/styles/
├── trpc/
│   ├── query-client.ts         # React Query factory (SuperJSON)
│   ├── react.tsx               # "use client" tRPC provider (httpBatchLink)
│   └── server.ts               # RSC tRPC client (createTRPCClient)
├── lib/
│   ├── auth-client.ts          # Better Auth React client (baseURL = NEXT_PUBLIC_API_URL)
│   └── get-server-session.ts   # RSC helper: forwards cookies to /api/auth/get-session
├── styles/globals.css          # Tailwind entrypoint
└── env.ts                      # @t3-oss/env-nextjs (client: NEXT_PUBLIC_API_URL)
```

## Conventions

- **Path alias.** `~/*` → `src/*` (defined in this workspace's `tsconfig.json`).
- **Client / server split.** Files importing React hooks or browser-only APIs must start with `"use client"`. Server-only code (anything importing `next/headers`, `next/headers().cookies()`, `db`, etc.) must use `import "server-only"` at the top.
- **Dynamic rendering.** Any server component that calls `headers()` (e.g. `getServerSession`) must set `export const dynamic = "force-dynamic"`, otherwise `next build` will fail prerender.
- **No comments in code** unless the user asks.

## tRPC usage

There are two clients and they're not interchangeable.

### Client components (`"use client"`)
```ts
"use client";
import { api } from "~/trpc/react";

const { data } = api.post.getLatest.useSuspenseQuery();
const create = api.post.create.useMutation();
```

### Server components (RSC)
```ts
import "server-only";
import { api } from "~/trpc/server";

const hello = await api.post.hello.query({ text: "world" });
```
**Note:** `api` here is a vanilla `createTRPCClient`, not a caller. Use `.query()` / `.mutate()` — you cannot `await api.post.hello({...})` like before the split.

## Auth usage

- **Client:** `authClient` from `~/lib/auth-client`. Examples: `authClient.signIn.social({ provider: "github", callbackURL: "/" })`, `authClient.signOut()`, `authClient.getSession()`.
- **Server:** `getServerSession()` from `~/lib/get-server-session` (forwards the request's `Cookie` header to the API). Returns `null` when unauthenticated.

Never import `better-auth` directly to talk to the API — always go through `authClient` (client) or `getServerSession` (server).

## Adding things

### A new page
- `src/app/<route>/page.tsx`.
- If it reads cookies / uses `getServerSession`, add `export const dynamic = "force-dynamic"`.
- If it has interactive UI, extract that to a `_components/` file with `"use client"`.

### A new tRPC procedure consumer
- Client: `api.<router>.<proc>.useQuery(...)` etc. — types come from `AppRouter` automatically.
- Server: `api.<router>.<proc>.query(...)` / `.mutate(...)` from `~/trpc/server`.

## Gotchas

- **No in-process caller.** RSC tRPC calls always go over HTTP to the API. Don't try to import `createCaller` or `createHydrationHelpers` from `@xicar/api-service` — that's a runtime boundary.
- **Cookies are first-party to the API.** The tRPC client in `trpc/react.tsx` and `trpc/server.ts` uses `credentials: "include"` so the session cookie travels with cross-origin requests.
- **`NEXT_PUBLIC_API_URL`** must be set in `apps/app/.env` (see `.env.example`). It's a public var (used in client bundles).
- **CORS.** The API is configured to allow `http://localhost:3000`. If you change the app's port, update `CORS_ORIGINS` and `TRUSTED_ORIGINS` in the API's `.env`.
