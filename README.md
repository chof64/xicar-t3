# xicar-t3

A T3 Stack monorepo split into a backend service and a frontend app.

## Structure

```
.
├── apps/
│   └── app/          # Next.js 15 frontend (port 3000)
├── services/
│   └── api/          # Hono + tRPC + Better Auth + Drizzle (port 4000)
├── packages/
│   └── api/          # Shared AppRouter type (@xicar/api, types-only)
├── docs/
│   └── ARCHITECTURE.md
├── pnpm-workspace.yaml
├── turbo.json
└── tsconfig.base.json
```

## Prerequisites

- Node.js >= 20
- pnpm 11 (`npm i -g pnpm`)
- A Google OAuth Web application client — **set the authorized redirect URI to** `http://localhost:4000/api/auth/callback/google`

## Quick start

```bash
pnpm install
cp services/api/.env.example services/api/.env
cp apps/app/.env.example apps/app/.env
# fill in the env files

pnpm db:push     # set up the SQLite schema in services/api
pnpm dev         # runs api on :4000 and app on :3000 via turbo
```

Open <http://localhost:3000>.

## Scripts

| Command              | What it does                                       |
|----------------------|----------------------------------------------------|
| `pnpm dev`           | Run all packages in dev mode                       |
| `pnpm dev:api`       | Run only `services/api`                            |
| `pnpm dev:app`       | Run only `apps/app`                                |
| `pnpm build`         | Build all packages                                 |
| `pnpm typecheck`     | TypeScript check across the workspace              |
| `pnpm check`         | Biome check                                        |
| `pnpm db:generate`   | Generate Drizzle migrations                        |
| `pnpm db:migrate`    | Run Drizzle migrations                             |
| `pnpm db:push`       | Push schema directly to DB (dev)                   |
| `pnpm db:studio`     | Drizzle Studio                                     |

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — system architecture, request lifecycle, env vars by package.
- [AGENTS.md](AGENTS.md) — root agent guide: workspace map, conventions, recipes for adding things.
- [apps/app/AGENTS.md](apps/app/AGENTS.md) — frontend guide.
- [services/api/AGENTS.md](services/api/AGENTS.md) — backend guide.
- [packages/api/AGENTS.md](packages/api/AGENTS.md) — shared types guide.
