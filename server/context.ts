import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { getSessionUser } from "./auth";

export async function createContext({ req, res }: CreateExpressContextOptions) {
  return { req, res, user: getSessionUser(req) };
}

export type TrpcContext = Awaited<ReturnType<typeof createContext>>;
