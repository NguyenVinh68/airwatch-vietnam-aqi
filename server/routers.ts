import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { allowAuthAttempt, clearSession, issueSession, loginAccount, registerAccount } from "./auth";
import { airwatchRouter } from "./airwatch";
import { publicProcedure, router } from "./trpc";

const emailSchema = z.string().trim().email("Email chưa đúng định dạng.").max(254).transform(value => value.toLowerCase());
const passwordSchema = z.string().min(8, "Mật khẩu cần ít nhất 8 ký tự.").max(128);

export const appRouter = router({
  auth: router({
    me: publicProcedure.query(({ ctx }) => ctx.user),
    register: publicProcedure
      .input(z.object({ name: z.string().trim().min(2, "Tên cần ít nhất 2 ký tự.").max(80), email: emailSchema, password: passwordSchema }))
      .mutation(async ({ input, ctx }) => {
        if (!allowAuthAttempt(ctx.req.ip ?? "unknown", "register")) {
          throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Thử đăng ký lại sau ít phút." });
        }
        try {
          const account = await registerAccount(input);
          await issueSession(ctx.req, ctx.res, account.user.id);
          return account;
        } catch (error) {
          if (error instanceof Error && error.message === "EMAIL_TAKEN") {
            throw new TRPCError({ code: "CONFLICT", message: "Email này đã có tài khoản." });
          }
          if (error instanceof Error && error.message === "PASSWORD_TOO_LONG") {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Mật khẩu vượt quá giới hạn cho phép." });
          }
          throw error;
        }
      }),
    login: publicProcedure
      .input(z.object({ email: emailSchema, password: passwordSchema }))
      .mutation(async ({ input, ctx }) => {
        if (!allowAuthAttempt(ctx.req.ip ?? "unknown", "login")) {
          throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Thử đăng nhập lại sau ít phút." });
        }
        const user = await loginAccount(input.email, input.password);
        if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Email hoặc mật khẩu chưa đúng." });
        await issueSession(ctx.req, ctx.res, user.id);
        return user;
      }),
    logout: publicProcedure.mutation(async ({ ctx }) => {
      await clearSession(ctx.req, ctx.res);
      return { success: true } as const;
    }),
  }),
  airwatch: airwatchRouter,
});

export type AppRouter = typeof appRouter;
