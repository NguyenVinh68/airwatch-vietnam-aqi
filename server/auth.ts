import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { parse as parseCookie } from "cookie";
import { createUser, getOrCreateSetting, getStoredUserByEmail, getUserById, type AirwatchUser } from "./database";

export const COOKIE_NAME = "airwatch_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;
const MAX_PASSWORD_BYTES = 128;
const SCRYPT_OPTIONS = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

const sessionSecret = () =>
  Buffer.from(
    getOrCreateSetting("session_secret", () => randomBytes(32).toString("hex")),
    "hex"
  );

function cookieOptions(req: Request) {
  return {
    httpOnly: true,
    path: "/",
    sameSite: "lax" as const,
    secure: req.secure || process.env.NODE_ENV === "production",
    maxAge: SESSION_SECONDS * 1000,
  };
}

export function issueSession(req: Request, res: Response, userId: number) {
  const payload = Buffer.from(
    JSON.stringify({ userId, expiresAt: Date.now() + SESSION_SECONDS * 1000 })
  ).toString("base64url");
  const signature = createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
  res.cookie(COOKIE_NAME, `${payload}.${signature}`, cookieOptions(req));
}

export function clearSession(req: Request, res: Response) {
  res.clearCookie(COOKIE_NAME, { ...cookieOptions(req), maxAge: undefined });
}

export function getSessionUser(req: Request): AirwatchUser | null {
  try {
    const token = parseCookie(req.headers.cookie ?? "")[COOKIE_NAME];
    if (!token) return null;
    const [payload, signature, extra] = token.split(".");
    if (!payload || !signature || extra) return null;
    const expected = createHmac("sha256", sessionSecret()).update(payload).digest();
    const supplied = Buffer.from(signature, "base64url");
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      userId?: unknown;
      expiresAt?: unknown;
    };
    if (
      typeof session.userId !== "number" ||
      !Number.isInteger(session.userId) ||
      typeof session.expiresAt !== "number" ||
      session.expiresAt <= Date.now()
    ) {
      return null;
    }
    return getUserById(session.userId) ?? null;
  } catch {
    return null;
  }
}

function derivePassword(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, SCRYPT_OPTIONS, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function registerAccount(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: AirwatchUser; firstUser: boolean }> {
  if (Buffer.byteLength(input.password, "utf8") > MAX_PASSWORD_BYTES) {
    throw new Error("PASSWORD_TOO_LONG");
  }
  if (getStoredUserByEmail(input.email)) throw new Error("EMAIL_TAKEN");
  const salt = randomBytes(16).toString("hex");
  const hash = await derivePassword(input.password, salt);
  try {
    return createUser({
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      passwordSalt: salt,
      passwordHash: hash.toString("hex"),
    });
  } catch (error) {
    if ((error as { code?: string }).code === "SQLITE_CONSTRAINT_UNIQUE") {
      throw new Error("EMAIL_TAKEN");
    }
    throw error;
  }
}

export async function loginAccount(email: string, password: string): Promise<AirwatchUser | null> {
  if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) return null;
  const stored = getStoredUserByEmail(email.trim().toLowerCase());
  const salt = stored?.passwordSalt ?? "airwatch-unknown-account-salt";
  const actual = await derivePassword(password, salt);
  if (!stored) return null;
  const expected = Buffer.from(stored.passwordHash, "hex");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  return { id: stored.id, name: stored.name, email: stored.email, role: stored.role };
}

const attempts = new Map<string, number[]>();
export function allowAuthAttempt(ip: string, action: "login" | "register"): boolean {
  const now = Date.now();
  const key = `${action}:${ip || "local"}`;
  const recent = (attempts.get(key) ?? []).filter(time => now - time < 10 * 60 * 1000);
  const limit = action === "login" ? 12 : 5;
  if (recent.length >= limit) {
    attempts.set(key, recent);
    return false;
  }
  recent.push(now);
  attempts.set(key, recent);
  return true;
}
