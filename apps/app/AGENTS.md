# AGENTS.md — `apps/app`

Frontend workspace. Next.js 15 App Router + React 19 + tRPC client + Better Auth React client.

Built as a **fully static site** (`output: "export"`) and rendered entirely on the client. There are no server components, no RSC data fetching, and no API routes in this workspace — everything goes over HTTP from the browser to `services/api`.

Runs on **port 3000** and talks to the backend at `http://localhost:4000` via `NEXT_PUBLIC_API_URL`.

## File map

```
src/
├── app/
│   ├── layout.tsx              # Root layout, mounts <TRPCReactProvider>
│   ├── page.tsx                # Home (client component, static)
│   ├── _components/
│   │   ├── auth-buttons.tsx    # Client component: sign-in / sign-out (useSession)
│   │   └── post.tsx            # Client component: greeting + latest post + create
│   └── globals.css             # (Tailwind) — kept under src/styles/
├── components/
│   └── ui/                     # shadcn-generated UI primitives (added via `pnpm dlx shadcn add`)
├── trpc/
│   ├── query-client.ts         # React Query factory (SuperJSON)
│   └── react.tsx               # "use client" tRPC provider (httpBatchLink)
├── lib/
│   ├── auth-client.ts          # Better Auth React client (baseURL = NEXT_PUBLIC_API_URL)
│   └── utils.ts                # shadcn `cn()` helper (clsx + tailwind-merge)
├── styles/globals.css          # Tailwind entrypoint (+ shadcn design tokens)
└── env.ts                      # @t3-oss/env-nextjs (client: NEXT_PUBLIC_API_URL)
```

Top-level: `components.json` (shadcn config — `style: base-luma`, `baseColor: neutral`, `theme: emerald`, `font: inter`, `iconLibrary: lucide`).

## Conventions

- **Path alias.** `~/*` → `src/*` (defined in this workspace's `tsconfig.json`).
- **Client-only.** Every component is a client component. All tRPC calls, auth checks, and data fetching happen in the browser via React Query / `authClient.useSession()`. Server-only APIs (`next/headers`, `db`, `server-only`) are not used here.
- **No comments in code** unless the user asks.

## tRPC usage

There is only one tRPC client and it is for client components. All hooks are React Query hooks.

```ts
"use client";
import { api } from "~/trpc/react";

const { data } = api.post.getLatest.useSuspenseQuery();
const create = api.post.create.useMutation();
```

`useSuspenseQuery` suspends — wrap the consumer in a `<Suspense>` boundary so the static HTML still has something meaningful to render.

## Auth usage

- `authClient` from `~/lib/auth-client`. Examples: `authClient.signIn.social({ provider: "google", callbackURL: "/" })`, `authClient.signOut()`, `authClient.useSession()`.
- Use `authClient.useSession()` for the current session — it returns `{ data, isPending, error, refetch }`. No SSR/RSC equivalent exists; render a loading state while `isPending`.

Never import `better-auth` directly to talk to the API — always go through `authClient`.

## Adding things

### A new page
- `src/app/<route>/page.tsx`. Mark it `"use client"` if it uses hooks.
- Wrap interactive pieces in a `_components/` file marked `"use client"` to keep the page readable.
- Anything depending on `useSuspenseQuery` or `authClient.useSession()` must be inside a `<Suspense>` boundary.

### A new tRPC procedure consumer
- Client: `api.<router>.<proc>.useQuery(...)` / `.useSuspenseQuery(...)` / `.useMutation(...)` — types come from `AppRouter` automatically.
- The single client lives at `~/trpc/react`. Don't add an RSC twin — this workspace is static.

### A new shadcn component
- Run `pnpm dlx shadcn@latest add <component>` from `apps/app/`. Files land in `src/components/ui/` (alias `~/components/ui`) per `components.json`. Generated code is `"use client"` and works under static export.
- The preset is `base-luma` (luma style, neutral base, emerald primary, Inter font, lucide icons). To switch theme or font only, use `pnpm dlx shadcn@latest apply b2D0xPGVM --only theme,font` from `apps/app/`.
- Style helper: `import { cn } from "~/lib/utils"` for conditional class merging.

## Static export caveats

- `next build` produces a static `out/` directory. `next start` does not apply; use `pnpm preview` (or any static host) to serve it.
- `next/image` cannot optimize at runtime — `images.unoptimized: true` is set in `next.config.js`. Use plain `<img>` or self-optimized assets.
- `next/font/google` works because the fonts are downloaded at build time and self-hosted.
- All data fetching must be client-driven. Do not introduce `headers()`, `cookies()`, `fetch()` in server context, or any file using `import "server-only"`.
- `trailingSlash: true` is set so static hosts can serve `/about/` and `/about.html` interchangeably.

## Gotchas

- **No in-process caller.** All tRPC calls go over HTTP from the browser to the API. Don't try to import `createCaller` or `createHydrationHelpers` from `@xicar/api-service` — that package lives on the server.
- **Cookies are first-party to the API.** The tRPC client in `trpc/react.tsx` uses `credentials: "include"` so the session cookie travels with cross-origin requests.
- **`NEXT_PUBLIC_API_URL`** must be set in `apps/app/.env` (see `.env.example`). It's a public var (used in client bundles).
- **CORS.** The API is configured to allow `http://localhost:3000`. If you change the app's port, update `CORS_ORIGINS` and `TRUSTED_ORIGINS` in the API's `.env`.