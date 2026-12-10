import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { ZodError } from "zod";
import type { TrpcContext } from "./context";

/** Turns Zod's JSON issue list into the first readable message so the UI never shows raw JSON. */
export function readableZodMessage(error: ZodError): string {
  const messages = Array.from(new Set(error.issues.map(issue => issue.message).filter(Boolean)));
  return messages.length ? messages.join(" ") : "Dữ liệu gửi lên chưa hợp lệ.";
}

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    if (error.cause instanceof ZodError) {
      return { ...shape, message: readableZodMessage(error.cause) };
    }
    return shape;
  },
});
export const router = t.router;
export const publicProcedure = t.procedure;

export const protectedProcedure = t.procedure.use(
  t.middleware(({ ctx, next }) => {
    if (!ctx.user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Vui lòng đăng nhập." });
    return next({ ctx: { ...ctx, user: ctx.user } });
  })
);

export const adminProcedure = t.procedure.use(
  t.middleware(({ ctx, next }) => {
    if (!ctx.user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Vui lòng đăng nhập." });
    if (ctx.user.role !== "admin") {
      throw new TRPCError({ code: "FORBIDDEN", message: "Tài khoản chưa có quyền quản trị." });
    }
    return next({ ctx: { ...ctx, user: ctx.user } });
  })
);
