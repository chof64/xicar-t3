import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

const csv = () =>
	z
		.string()
		.default("")
		.transform((s) =>
			s
				.split(",")
				.map((x) => x.trim())
				.filter(Boolean),
		);

export const env = createEnv({
	server: {
		BETTER_AUTH_SECRET: z.string().min(1),
		BETTER_AUTH_URL: z.string().url(),
		BETTER_AUTH_GITHUB_CLIENT_ID: z.string(),
		BETTER_AUTH_GITHUB_CLIENT_SECRET: z.string(),
		DATABASE_URL: z.string().url(),
		TRUSTED_ORIGINS: csv(),
		CORS_ORIGINS: csv(),
		PORT: z.coerce.number().int().positive().default(4000),
		NODE_ENV: z
			.enum(["development", "test", "production"])
			.default("development"),
	},
	runtimeEnv: process.env,
	emptyStringAsUndefined: true,
	skipValidation: !!process.env.SKIP_ENV_VALIDATION,
});
