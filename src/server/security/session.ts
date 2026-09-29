import "server-only";
import { cookies } from "next/headers";
import type { Session } from "@/server/domain/types";
import { randomToken } from "./crypto";

/**
 * Server-side sessions: opaque 256-bit IDs in an httpOnly cookie; the session state never
 * leaves the server. 30-minute idle timeout, 8-hour absolute lifetime.
 * (In-process store for the MVP — move to Redis/Postgres for horizontal scaling.)
 */
// `__Host-` cookies must be Secure, which browsers drop over plain HTTP (e.g. a LAN IP).
// So the hardened name is used whenever the request arrived over HTTPS, the plain one otherwise.
const SECURE_COOKIE = "__Host-meridian_sid";
const PLAIN_COOKIE = "meridian_sid";
const IDLE_MS = 30 * 60_000;
const ABSOLUTE_MS = 8 * 3600_000;

const g = globalThis as unknown as { __meridianSessions?: Map<string, Session> };
const sessions = (g.__meridianSessions ??= new Map());

export class UnauthorizedError extends Error {
  constructor() {
    super("Authentication required");
  }
}

export async function createSession(userId: string, opts: { secure: boolean }): Promise<Session> {
  const now = Date.now();
  const s: Session = { id: randomToken(32), userId, createdAt: now, lastSeenAt: now, expiresAt: now + ABSOLUTE_MS };
  sessions.set(s.id, s);
  const jar = await cookies();
  jar.set(opts.secure ? SECURE_COOKIE : PLAIN_COOKIE, s.id, {
    httpOnly: true,
    secure: opts.secure,
    sameSite: "lax",
    path: "/",
    maxAge: ABSOLUTE_MS / 1000,
  });
  return s;
}

export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const id = jar.get(SECURE_COOKIE)?.value ?? jar.get(PLAIN_COOKIE)?.value;
  if (!id) return null;
  const s = sessions.get(id);
  if (!s) return null;
  const now = Date.now();
  if (now > s.expiresAt || now - s.lastSeenAt > IDLE_MS) {
    sessions.delete(id);
    return null;
  }
  s.lastSeenAt = now;
  return s;
}

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) throw new UnauthorizedError();
  return s;
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  for (const name of [SECURE_COOKIE, PLAIN_COOKIE]) {
    const id = jar.get(name)?.value;
    if (id) sessions.delete(id);
    if (id) jar.delete(name);
  }
}

export function destroyUserSessions(userId: string): void {
  for (const [id, s] of sessions) if (s.userId === userId) sessions.delete(id);
}
