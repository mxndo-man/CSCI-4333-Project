import "server-only";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { fail, str } from "../http";
import { exec, one, withTransaction } from "./db";
import { createCart } from "./modification";
import { validateEmail } from "./validation";

// Authentication set. Sessions are stateless HMAC-signed cookies (no extra table),
// and each signature includes the password hash, so changing a password logs out
// every other session.

export type SessionUser = { userId: number; displayName: string; email: string; role: "user" | "admin" };

const COOKIE = "chronos_session";
const SESSION_TTL = 60 * 60 * 24 * 7; // 7 days, seconds
const RESET_TTL = 60 * 30; // 30 minutes
const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (32+ chars)");
  return s;
}

const sign = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url");

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// ---------- passwords ----------

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, salt, hash] = stored.split("$");
  if (algo !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const actual = await scryptAsync(password, Buffer.from(salt, "base64"), expected.length);
  return timingSafeEqual(actual, expected);
}

function checkNewPassword(pw: unknown): string {
  const p = String(pw ?? "");
  if (p.length < 8 || p.length > 128) fail(400, "Password must be 8–128 characters.");
  return p;
}

function checkDisplayName(raw: unknown): string {
  const name = str(raw, 100);
  if (name.length < 2 || name.length > 25) fail(400, "Display name must be 2–25 characters.");
  return name;
}

// ---------- rate limiting ----------

// shortcut: in-memory per serverless instance, so limits are per instance; move to Redis/Upstash for strict global limits.
const hits = new Map<string, { count: number; reset: number }>();
let nextPruneAt = 0;

function pruneExpiredRateLimits(now: number): void {
  //prune at most once per minute so normal login traffic does not scan the map repeatedly.
  if (now < nextPruneAt) return;
  for (const [key, entry] of hits) {
    if (entry.reset < now) hits.delete(key);
  }
  nextPruneAt = now + 60_000;
}

export function rateLimit(key: string, limit: number, windowMs: number): void {
  const now = Date.now();
  pruneExpiredRateLimits(now);
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    return;
  }
  if (++entry.count > limit) fail(429, "Too many attempts. Please wait a few minutes and try again.");
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "local";
}

// ---------- sessions ----------

function sessionToken(userId: number, passwordHash: string, purpose: string, ttl: number): string {
  const exp = Math.floor(Date.now() / 1000) + ttl;
  return `${userId}.${exp}.${sign(`${purpose}.${userId}.${exp}.${passwordHash}`)}`;
}

async function readToken(token: string | undefined, purpose: string) {
  const [uid, exp, sig] = (token ?? "").split(".");
  const userId = Number(uid);
  if (!Number.isInteger(userId) || !sig || Number(exp) < Date.now() / 1000) return null;
  const user = await one(
    "SELECT userId, displayName, email, role, userPassword FROM users WHERE userId = ?",
    [userId],
  );
  if (!user || !safeEqual(sig, sign(`${purpose}.${userId}.${exp}.${user.userPassword}`))) return null;
  return user;
}

async function setSessionCookie(userId: number, passwordHash: string) {
  (await cookies()).set(COOKIE, sessionToken(userId, passwordHash, "session", SESSION_TTL), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL,
  });
}

export async function validateSession(token: string | undefined): Promise<SessionUser | null> {
  const user = await readToken(token, "session");
  if (!user) return null;
  const { userPassword: _omit, ...safe } = user;
  return safe as SessionUser;
}

/** Current user for this request (cached per request). */
export const getSessionUser = cache(async (): Promise<SessionUser | null> =>
  validateSession((await cookies()).get(COOKIE)?.value),
);

/** For pages: redirects guests to /login. */
export async function requireUser(nextPath: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return user;
}

/** For API routes: 401 for guests. */
export async function requireApiUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) fail(401, "Please log in.");
  return user!;
}

// ---------- account actions ----------

export async function createUser(input: Record<string, unknown>): Promise<SessionUser> {
  const email = validateEmail(input.email);
  const displayName = checkDisplayName(input.displayName);
  const hash = await hashPassword(checkNewPassword(input.password));
  const userId = await withTransaction(async (conn) => {
    if (await one("SELECT 1 FROM users WHERE email = ?", [email], conn)) fail(409, "That email is already registered.");
    const res = await exec("INSERT INTO users (displayName, userPassword, email) VALUES (?, ?, ?)", [displayName, hash, email], conn);
    await createCart(conn, res.insertId);
    return res.insertId;
  });
  await setSessionCookie(userId, hash);
  return { userId, displayName, email, role: "user" };
}

export async function login(emailRaw: unknown, password: unknown): Promise<SessionUser> {
  const email = String(emailRaw ?? "").trim().toLowerCase();
  const key = `login:${await clientIp()}`;
  rateLimit(key, 10, 15 * 60_000);
  const user = await one("SELECT userId, displayName, email, role, userPassword FROM users WHERE email = ?", [email]);
  if (!user || !(await verifyPassword(String(password ?? ""), user.userPassword))) fail(401, "Incorrect email or password.");
  hits.delete(key); // only failed attempts count toward the limit
  await setSessionCookie(user!.userId, user!.userPassword);
  return { userId: user!.userId, displayName: user!.displayName, email: user!.email, role: user!.role };
}

export async function logout(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

export async function changePassword(userId: number, current: unknown, next: unknown): Promise<void> {
  rateLimit(`pw:${userId}`, 10, 15 * 60_000);
  const user = await one("SELECT userPassword FROM users WHERE userId = ?", [userId]);
  if (!user || !(await verifyPassword(String(current ?? ""), user.userPassword))) fail(400, "Current password is incorrect.");
  const hash = await hashPassword(checkNewPassword(next));
  await exec("UPDATE users SET userPassword = ? WHERE userId = ?", [hash, userId]);
  await setSessionCookie(userId, hash); // keep this browser signed in; others are logged out
}

/**
 * Step 1 of reset. Returns a one-time link valid for 30 minutes.
 * Preview: there is no mail server, so the link is "sent" by returning it to the page and logging it.
 */
export async function requestPasswordReset(emailRaw: unknown): Promise<string | null> {
  rateLimit(`reset:${await clientIp()}`, 5, 15 * 60_000);
  const user = await one("SELECT userId, userPassword FROM users WHERE email = ?", [String(emailRaw ?? "").trim().toLowerCase()]);
  if (!user) return null;
  const link = `/reset-password?token=${sessionToken(user.userId, user.userPassword, "reset", RESET_TTL)}`;
  console.log(`[simulated email] password reset for user ${user.userId}: ${link}`);
  return link;
}

/** Step 2 of reset. The token is tied to the old hash, so it works only once. */
export async function resetPassword(token: unknown, next: unknown): Promise<void> {
  const user = await readToken(String(token ?? ""), "reset");
  if (!user) fail(400, "This reset link is invalid or has expired.");
  const hash = await hashPassword(checkNewPassword(next));
  await exec("UPDATE users SET userPassword = ? WHERE userId = ?", [hash, user!.userId]);
}

export async function updateEmail(userId: number, raw: unknown, password: unknown): Promise<void> {
  const email = validateEmail(raw);
  const user = await one("SELECT userPassword FROM users WHERE userId = ?", [userId]);
  if (!user || !(await verifyPassword(String(password ?? ""), user.userPassword))) fail(400, "Password is incorrect.");
  if (await one("SELECT 1 FROM users WHERE email = ? AND userId <> ?", [email, userId])) fail(409, "That email is already in use.");
  await exec("UPDATE users SET email = ? WHERE userId = ?", [email, userId]);
}

export async function updateDisplayName(userId: number, raw: unknown): Promise<void> {
  await exec("UPDATE users SET displayName = ? WHERE userId = ?", [checkDisplayName(raw), userId]);
}

export async function updateBillingInfo(userId: number, input: Record<string, unknown>): Promise<void> {
  const zip = str(input.zip, 10);
  if (zip && !/^[A-Za-z0-9 -]{3,10}$/.test(zip)) fail(400, "Enter a valid ZIP / postal code.");
  await exec("UPDATE users SET street = ?, city = ?, province = ?, zip = ?, country = ? WHERE userId = ?", [
    str(input.street) || null, str(input.city, 100) || null, str(input.province, 100) || null, zip || null, str(input.country, 100) || null, userId,
  ]);
}

export async function updateBankId(userId: number, raw: unknown): Promise<void> {
  const bankId = String(raw ?? "").replace(/\s/g, "");
  if (bankId && !/^\d{6,18}$/.test(bankId)) fail(400, "Bank ID must be 6–18 digits.");
  await exec("UPDATE users SET bankId = ? WHERE userId = ?", [bankId || null, userId]);
}
