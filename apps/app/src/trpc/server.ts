import "server-only";

import { createTRPCClient, httpBatchLink } from "@trpc/client";

import type { AppRouter } from "@xicar/api";
import { headers } from "next/headers";
import SuperJSON from "superjson";

import { env } from "~/env";

/**
 * Server-side tRPC client used inside React Server Components.
 *
 * Forwards the incoming request's cookies/auth headers so that the API can
 * resolve the session via Better Auth.
 */
export const api = createTRPCClient<AppRouter>({
	links: [
		httpBatchLink({
			transformer: SuperJSON,
			url: `${env.NEXT_PUBLIC_API_URL}/api/trpc`,
			headers: async () => {
				const heads = new Headers(await headers());
				heads.set("x-trpc-source", "rsc");
				return heads;
			},
			fetch(url, options) {
				return fetch(url, { ...options, credentials: "include" });
			},
		}),
	],
});
