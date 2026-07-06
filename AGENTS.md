# AGENTS.md — root

Practical guide for AI agents (and humans) working in this monorepo.

## Workspace map

| Path | Package | Purpose | Port |
|---|---|---|---|
| `apps/app/` | `@xicar/app` | Next.js 15 frontend (static export, client-only) | 3000 |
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
- The app is fully static and client-only. Mark interactive pages `"use client"` and wrap `useSuspenseQuery` consumers in `<Suspense>`.
- Use `import { api } from "~/trpc/react"` everywhere — there is no RSC tRPC client in this workspace.

### New shadcn component
- Run `pnpm dlx shadcn@latest add <component>` from `apps/app/`. Output lands in `src/components/ui/` per `apps/app/components.json` (style `base-luma`, `baseColor: neutral`, theme `emerald`, font `inter`, icons `lucide`).
- The `cn()` helper at `apps/app/src/lib/utils.ts` is the canonical class-merge utility for shadcn-generated components.

### New database table
- Edit `services/api/src/db/schema.ts`. **Prefix the SQL table name with `xicar-t3_`** (the Drizzle config filters on this prefix).
- Run `pnpm db:push` (dev) or `pnpm db:generate && pnpm db:migrate` (prod).

### New workspace package
1. Create the dir under `apps/`, `services/`, or `packages/`.
2. Add a `package.json` with a unique name (e.g. `@xicar/foo`).
3. Reference other workspaces with `"<dep>": "workspace:*"`.
4. Add the package to `pnpm-workspace.yaml` (already covers all `*` globs).

## Watch-outs

- **Google OAuth callback URL** is `http://localhost:4000/api/auth/callback/google`. Update the Google OAuth Client's callback setting to match — the frontend's port (3000) is no longer correct post-split.
- **Better Auth `baseURL`** (in `services/api/src/auth/config.ts`) and the `BETTER_AUTH_URL` env must agree. The `redirectURI` for providers is derived from `BETTER_AUTH_URL`.
- **`trustedOrigins`** in Better Auth config must include the frontend origin (`http://localhost:3000`) so post-login redirects aren't rejected.
- **Cookies** are scoped to the API origin by default. Cross-origin tRPC fetches from the app use `credentials: "include"` (set in `apps/app/src/trpc/react.tsx`).
- **All tRPC calls happen in the browser.** There is no RSC client in this workspace — `apps/app` is built with `output: "export"`. Don't reintroduce `src/trpc/server.ts` or `get-server-session.ts` server helpers.
- **`packages/api` is types-only.** Do not add runtime dependencies or side-effect imports to it.
- **Do not reintroduce** `src/app/api/auth/...` or `src/app/api/trpc/...` route handlers — those concerns now live in `services/api`.


# Ultracite Code Standards

This project uses **Ultracite**, a zero-config preset that enforces strict code quality standards through automated formatting and linting.

## Quick Reference

- **Format code**: `pnpm dlx ultracite fix`
- **Check for issues**: `pnpm dlx ultracite check`
- **Diagnose setup**: `pnpm dlx ultracite doctor`

Biome (the underlying engine) provides robust linting and formatting. Most issues are automatically fixable.

---

## Core Principles

Write code that is **accessible, performant, type-safe, and maintainable**. Focus on clarity and explicit intent over brevity.

### Type Safety & Explicitness

- Use explicit types for function parameters and return values when they enhance clarity
- Prefer `unknown` over `any` when the type is genuinely unknown
- Use const assertions (`as const`) for immutable values and literal types
- Leverage TypeScript's type narrowing instead of type assertions
- Use meaningful variable names instead of magic numbers - extract constants with descriptive names

### Modern JavaScript/TypeScript

- Use arrow functions for callbacks and short functions
- Prefer `for...of` loops over `.forEach()` and indexed `for` loops
- Use optional chaining (`?.`) and nullish coalescing (`??`) for safer property access
- Prefer template literals over string concatenation
- Use destructuring for object and array assignments
- Use `const` by default, `let` only when reassignment is needed, never `var`

### Async & Promises

- Always `await` promises in async functions - don't forget to use the return value
- Use `async/await` syntax instead of promise chains for better readability
- Handle errors appropriately in async code with try-catch blocks
- Don't use async functions as Promise executors

### React & JSX

- Use function components over class components
- Call hooks at the top level only, never conditionally
- Specify all dependencies in hook dependency arrays correctly
- Use the `key` prop for elements in iterables (prefer unique IDs over array indices)
- Nest children between opening and closing tags instead of passing as props
- Don't define components inside other components
- Use semantic HTML and ARIA attributes for accessibility:
  - Provide meaningful alt text for images
  - Use proper heading hierarchy
  - Add labels for form inputs
  - Include keyboard event handlers alongside mouse events
  - Use semantic elements (`<button>`, `<nav>`, etc.) instead of divs with roles

### Error Handling & Debugging

- Remove `console.log`, `debugger`, and `alert` statements from production code
- Throw `Error` objects with descriptive messages, not strings or other values
- Use `try-catch` blocks meaningfully - don't catch errors just to rethrow them
- Prefer early returns over nested conditionals for error cases

### Code Organization

- Keep functions focused and under reasonable cognitive complexity limits
- Extract complex conditions into well-named boolean variables
- Use early returns to reduce nesting
- Prefer simple conditionals over nested ternary operators
- Group related code together and separate concerns

### Security

- Add `rel="noopener"` when using `target="_blank"` on links
- Avoid `dangerouslySetInnerHTML` unless absolutely necessary
- Don't use `eval()` or assign directly to `document.cookie`
- Validate and sanitize user input

### Performance

- Avoid spread syntax in accumulators within loops
- Use top-level regex literals instead of creating them in loops
- Prefer specific imports over namespace imports
- Avoid barrel files (index files that re-export everything)
- Use proper image components (e.g., Next.js `<Image>`) over `<img>` tags

### Framework-Specific Guidance

**Next.js:**
- Use Next.js `<Image>` component for images
- Use `next/head` or App Router metadata API for head elements
- Use Server Components for async data fetching instead of async Client Components

**React 19+:**
- Use ref as a prop instead of `React.forwardRef`

**Solid/Svelte/Vue/Qwik:**
- Use `class` and `for` attributes (not `className` or `htmlFor`)

---

## Testing

- Write assertions inside `it()` or `test()` blocks
- Avoid done callbacks in async tests - use async/await instead
- Don't use `.only` or `.skip` in committed code
- Keep test suites reasonably flat - avoid excessive `describe` nesting

## When Biome Can't Help

Biome's linter will catch most issues automatically. Focus your attention on:

1. **Business logic correctness** - Biome can't validate your algorithms
2. **Meaningful naming** - Use descriptive names for functions, variables, and types
3. **Architecture decisions** - Component structure, data flow, and API design
4. **Edge cases** - Handle boundary conditions and error states
5. **User experience** - Accessibility, performance, and usability considerations
6. **Documentation** - Add comments for complex logic, but prefer self-documenting code

---

Most formatting and common issues are automatically fixed by Biome. Run `pnpm dlx ultracite fix` before committing to ensure compliance.
