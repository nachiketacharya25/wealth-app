import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { GateClosedError } from "@/server/compliance/gates";
import { NotFoundError } from "@/server/repo/repository";
import { RateLimitError, rateLimit } from "@/server/security/rate-limit";
import { requireSession, UnauthorizedError } from "@/server/security/session";
import { ValidationError } from "@/server/services/assets";
import { meta } from "@/server/services/views";

type Params = Record<string, string>;

interface Ctx {
  userId: string;
  req: NextRequest;
  params: Params;
}

interface Opts {
  /** [capacity, perSeconds] token bucket per user+route. */
  limit?: [number, number];
  /** Return the body as-is (e.g. file downloads) instead of the {data, meta} envelope. */
  raw?: boolean;
}

/**
 * Single choke point for every protected API route:
 * session auth → same-origin check for mutations → rate limit → handler → error mapping.
 */
export function route<T>(fn: (ctx: Ctx) => Promise<T> | T, opts: Opts = {}) {
  return async (req: NextRequest, context: { params: Promise<Params> }) => {
    try {
      if (req.method !== "GET" && req.method !== "HEAD") assertSameOrigin(req);
      const session = await requireSession();
      if (opts.limit) rateLimit(`${session.userId}:${req.nextUrl.pathname}`, opts.limit[0], opts.limit[1]);
      const params = (await context.params) ?? {};
      const data = await fn({ userId: session.userId, req, params });
      if (opts.raw) return data as unknown as Response;
      return NextResponse.json({ data, meta: meta() });
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export function assertSameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) throw new ForbiddenError("Cross-origin request rejected");
}

export class ForbiddenError extends Error {}

export function errorResponse(err: unknown) {
  const e = err as Error;
  const body = (status: number, code: string, message: string, extra?: Record<string, string>) =>
    NextResponse.json({ error: { code, message } }, { status, headers: extra });
  if (err instanceof UnauthorizedError) return body(401, "UNAUTHORIZED", e.message);
  if (err instanceof ForbiddenError) return body(403, "FORBIDDEN", e.message);
  if (err instanceof GateClosedError) return body(403, "FEATURE_DISABLED", e.message);
  if (err instanceof NotFoundError) return body(404, "NOT_FOUND", e.message);
  if (err instanceof ValidationError) return body(422, "INVALID", e.message);
  if (err instanceof ZodError) return body(400, "BAD_REQUEST", err.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  if (err instanceof RateLimitError) return body(429, "RATE_LIMITED", "Too many requests. Please slow down.", { "Retry-After": String(err.retryAfterSec) });
  console.error("[api] unhandled", err);
  return body(500, "INTERNAL", "Something went wrong. No data was changed.");
}
