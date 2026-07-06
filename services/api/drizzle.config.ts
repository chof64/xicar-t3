import type { Config } from "drizzle-kit";

import { env } from "./src/env";

export default {
	schema: "./src/db/schema.ts",
	dialect: "sqlite",
	dbCredentials: {
		url: env.DATABASE_URL,
	},
	tablesFilter: ["xicar-t3_*"],
} satisfies Config;
