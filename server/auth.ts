import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { parse as parseCookie } from "cookie";
import { createRateLimiter } from "./rate-limit";
import {
  createSessionRecord,
  createUser,
  deleteSessionRecord,
  findActiveSession,
  getOrCreateSetting,
  getStoredUserByEmail,
  getUserById,
  type AirwatchUser,
} from "./database";

export const COOKIE_NAME = "airwatch_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;
const MAX_PASSWORD_BYTES = 128;
const SCRYPT_OPTIONS = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

let secretCache: Promise<Buffer> | null = null;
/**
 * HMAC key for session cookies. SESSION_SECRET (env) wins; otherwise one random key is stored
 * in the database so every serverless instance signs and verifies with the same key.
 */
const sessionSecret = (): Promise<Buffer> => {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv) return Promise.resolve(Buffer.from(fromEnv, "utf8"));
  secretCache ??= getOrCreateSetting("session_secret", () => randomBytes(32).toString("hex"))
    .then(value => Buffer.from(value, "hex"))
    .catch(error => {
      secretCache = null;
      throw error;
    });
  return secretCache;
};

function cookieOptions(req: Request) {
  return {
    httpOnly: true,
    path: "/",
    sameSite: "lax" as const,
    secure: req.secure || process.env.NODE_ENV === "production",
    maxAge: SESSION_SECONDS * 1000,
  };
}

export async function issueSession(req: Request, res: Response, userId: number): Promise<void> {
  const sessionId = randomBytes(24).toString("base64url");
  const expiresAt = Date.now() + SESSION_SECONDS * 1000;
  await createSessionRecord(sessionId, userId, expiresAt);
  const payload = Buffer.from(JSON.stringify({ sid: sessionId, userId, expiresAt })).toString("base64url");
  const signature = createHmac("sha256", await sessionSecret()).update(payload).digest("base64url");
  res.cookie(COOKIE_NAME, `${payload}.${signature}`, cookieOptions(req));
}

/** Verifies the cookie signature and shape; it does not check the server-side record. */
async function readSessionToken(req: Request): Promise<{ sid: string; userId: number; expiresAt: number } | null> {
  try {
    const token = parseCookie(req.headers.cookie ?? "")[COOKIE_NAME];
    if (!token) return null;
    const [payload, signature, extra] = token.split(".");
    if (!payload || !signature || extra) return null;
    const expected = createHmac("sha256", await sessionSecret()).update(payload).digest();
    const supplied = Buffer.from(signature, "base64url");
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return null;
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      sid?: unknown;
      userId?: unknown;
      expiresAt?: unknown;
    };
    if (
      typeof session.sid !== "string" ||
      typeof session.userId !== "number" ||
      !Number.isInteger(session.userId) ||
      typeof session.expiresAt !== "number" ||
      session.expiresAt <= Date.now()
    ) {
      return null;
    }
    return { sid: session.sid, userId: session.userId, expiresAt: session.expiresAt };
  } catch {
    return null;
  }
}

/** Revokes the current session on the server, then removes the cookie from the browser. */
export async function clearSession(req: Request, res: Response): Promise<void> {
  const token = await readSessionToken(req);
  if (token) await deleteSessionRecord(token.sid);
  res.clearCookie(COOKIE_NAME, { ...cookieOptions(req), maxAge: undefined });
}

export async function getSessionUser(req: Request): Promise<AirwatchUser | null> {
  const token = await readSessionToken(req);
  if (!token) return null;
  // A signed cookie is only valid while its server record exists (logout deletes it).
  const record = await findActiveSession(token.sid);
  if (!record || record.userId !== token.userId) return null;
  return (await getUserById(token.userId)) ?? null;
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
  if (await getStoredUserByEmail(input.email)) throw new Error("EMAIL_TAKEN");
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
  const stored = await getStoredUserByEmail(email.trim().toLowerCase());
  const salt = stored?.passwordSalt ?? "airwatch-unknown-account-salt";
  const actual = await derivePassword(password, salt);
  if (!stored) return null;
  const expected = Buffer.from(stored.passwordHash, "hex");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  return { id: stored.id, name: stored.name, email: stored.email, role: stored.role };
}

const TEN_MINUTES = 10 * 60 * 1000;
const loginLimiter = createRateLimiter({ limit: 12, windowMs: TEN_MINUTES });
const registerLimiter = createRateLimiter({ limit: 5, windowMs: TEN_MINUTES });

export function allowAuthAttempt(ip: string, action: "login" | "register"): boolean {
  return (action === "login" ? loginLimiter : registerLimiter).allow(ip || "local");
}
