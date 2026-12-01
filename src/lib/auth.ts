import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { config } from "./config";

const COOKIE = "note_session";
const secret = new TextEncoder().encode(config.authSecret);

export type Session = { sub: string; method: "password" | "google"; email?: string };

export async function createSession(payload: Session) {
  const token = await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${config.sessionDays}d`)
    .sign(secret);
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: config.sessionDays * 24 * 3600,
  });
}

export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload as unknown as Session;
  } catch {
    return null;
  }
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function verifyPassword(input: string) {
  if (config.passwordHash) return bcrypt.compare(input, config.passwordHash);
  if (config.password) return input === config.password;
  return false;
}

/** Simple in-memory rate limit: 5 failures per 15 minutes per IP. */
const failures = new Map<string, { count: number; until: number }>();
export function checkRateLimit(ip: string) {
  const f = failures.get(ip);
  if (f && f.until > Date.now() && f.count >= 5) return false;
  return true;
}
export function recordFailure(ip: string) {
  const f = failures.get(ip);
  if (!f || f.until < Date.now()) failures.set(ip, { count: 1, until: Date.now() + 15 * 60_000 });
  else f.count++;
}
export function clearFailures(ip: string) {
  failures.delete(ip);
}

export class Unauthorized extends Error {}
export async function requireSession() {
  const s = await getSession();
  if (!s) throw new Unauthorized("unauthorized");
  return s;
}
