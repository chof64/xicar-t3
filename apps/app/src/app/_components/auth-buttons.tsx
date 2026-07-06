"use client";

import { useState } from "react";

import { authClient } from "~/lib/auth-client";

export function AuthButtons(props: {
	session: { user?: { name?: string | null } | null } | null;
}) {
	const { session } = props;
	const [pending, setPending] = useState(false);

	if (!session) {
		return (
			<button
				className="rounded-full bg-white/10 px-10 py-3 font-semibold no-underline transition hover:bg-white/20"
				disabled={pending}
				onClick={async () => {
					setPending(true);
					await authClient.signIn.social({
						provider: "github",
						callbackURL: "/",
					});
					setPending(false);
				}}
				type="button"
			>
				Sign in with Github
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
