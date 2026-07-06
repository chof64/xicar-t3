import { exampleRouter } from "./routers/example";
import { postRouter } from "./routers/post";
import { createCallerFactory, createTRPCRouter } from "./trpc";

export const appRouter = createTRPCRouter({
	post: postRouter,
	example: exampleRouter,
});

export type AppRouter = typeof appRouter;
export const createCaller = createCallerFactory(appRouter);
