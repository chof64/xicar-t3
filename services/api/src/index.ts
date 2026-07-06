import { serve } from "@hono/node-server";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { Hono } from "hono";
import { cors } from "hono/cors";

import { auth } from "./auth";
import { env } from "./env";
import { appRouter } from "./trpc/root";
import { createTRPCContext } from "./trpc/trpc";

const app = new Hono();

app.use(
	"*",
	cors({
		origin: env.CORS_ORIGINS,
		credentials: true,
		allowHeaders: ["Content-Type", "Authorization", "x-trpc-source"],
		exposeHeaders: ["Set-Cookie"],
		allowMethods: ["GET", "POST", "OPTIONS"],
	}),
);

app.get("/api/health", (c) =>
	c.json({ ok: true, service: "@xicar/api-service" }),
);

app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

app.on(["GET", "POST"], "/api/trpc/*", (c) =>
	fetchRequestHandler({
		endpoint: "/api/trpc",
		req: c.req.raw,
		router: appRouter,
		createContext: () => createTRPCContext({ headers: c.req.raw.headers }),
		onError:
			env.NODE_ENV === "development"
				? ({ path, error }) => {
						console.error(
							`tRPC failed on ${path ?? "<no-path>"}: ${error.message}`,
						);
					}
				: undefined,
	}),
);

const port = env.PORT;

serve({ fetch: app.fetch, port }, (info) => {
	console.log(`@xicar/api-service listening on http://localhost:${info.port}`);
});

export type AppType = typeof app;
