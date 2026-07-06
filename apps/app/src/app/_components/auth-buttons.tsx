"use client";

import { useState } from "react";

import { authClient } from "~/lib/auth-client";

export function AuthButtons() {
	const { data: session, isPending } = authClient.useSession();
	const [pending, setPending] = useState(false);

	if (isPending) {
		return (
			<p className="text-2xl text-white/60">
				<span>Loading session...</span>
			</p>
		);
	}

	if (!session) {
		return (
			<button
				className="rounded-full bg-white/10 px-10 py-3 font-semibold no-underline transition hover:bg-white/20"
				disabled={pending}
				onClick={async () => {
					setPending(true);
					await authClient.signIn.social({
						provider: "google",
						callbackURL: `${window.location.origin}/`,
					});
					setPending(false);
				}}
				type="button"
			>
				Sign in with Google
			</button>
		);
	}

	return (
		<>
			<p className="text-center text-2xl text-white">
				<span>Logged in as {session.user?.name}</span>
			</p>
			<button
				className="rounded-full bg-white/10 px-10 py-3 font-semibold no-underline transition hover:bg-white/20"
				disabled={pending}
				onClick={async () => {
					setPending(true);
					await authClient.signOut();
					setPending(false);
				}}
				type="button"
			>
				Sign out
			</button>
		</>
	);
}
