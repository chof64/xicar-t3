import "server-only";

import { headers } from "next/headers";

import { env } from "~/env";

/**
 * Fetch the current session from the Better Auth API in a server component.
 *
 * Forwards the incoming request's `Cookie` header so the session cookie is
 * available on the API.
 */
export async function getServerSession(): Promise<unknown | null> {
	const heads = await headers();
	const cookie = heads.get("cookie") ?? "";

	const res = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/auth/get-session`, {
		headers: { cookie },
		cache: "no-store",
	});

	if (!res.ok) return null;
	return res.json();
}
