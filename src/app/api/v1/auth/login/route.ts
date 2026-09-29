import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { audit } from "@/server/audit/audit";
import { assertSameOrigin, errorResponse } from "@/server/api/handler";
import { repo } from "@/server/repo/repository";
import { verifyPassword } from "@/server/security/crypto";
import { RateLimitError, assertNotLimited, rateLimit } from "@/server/security/rate-limit";
import { createSession, destroySession } from "@/server/security/session";

const Body = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(1).max(200),
  next: z.string().max(300).optional(),
});

const DUMMY_HASH = "scrypt$16384$AAAAAAAAAAAAAAAAAAAAAA==$" + "A".repeat(86) + "==";

/** Only same-site relative paths are allowed as post-login destinations. */
function safeNext(next?: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/api/") ? next : "/";
}

/**
 * Accepts both JSON (fetch from the hydrated page) and a native form POST, so signing in
 * works even if client JavaScript fails to load. Form posts get a 303 redirect back.
 */
export async function POST(req: NextRequest) {
  const isForm = (req.headers.get("content-type") ?? "").includes("application/x-www-form-urlencoded");
  const redirect = (path: string) => NextResponse.redirect(new URL(path, req.url), 303);
  try {
    assertSameOrigin(req);
    const raw = isForm ? Object.fromEntries(await req.formData()) : await req.json();
    const parsed = Body.safeParse(raw);
    if (!parsed.success) {
      return isForm
        ? redirect("/login?error=invalid")
        : NextResponse.json({ error: { code: "INVALID_CREDENTIALS", message: "Enter a valid email and password." } }, { status: 400 });
    }
    const { email, password, next } = parsed.data;
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    const limiterKey = `login:${ip}:${email}`;

    assertNotLimited(limiterKey, 10, 300); // locked out: don't even check the password
    const user = repo().findUserByEmail(email);
    // Same response and similar timing whether or not the user exists.
    const ok = user ? verifyPassword(password, user.passwordHash) : (verifyPassword(password, DUMMY_HASH), false);
    if (!user || !ok) {
      rateLimit(limiterKey, 10, 300); // only failed attempts consume the budget
      if (user) audit(user.id, "auth.login_failed", { actor: "system" });
      return isForm
        ? redirect(`/login?error=invalid${next ? `&next=${encodeURIComponent(safeNext(next))}` : ""}`)
        : NextResponse.json({ error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect." } }, { status: 401 });
    }

    const secure = req.nextUrl.protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
    await destroySession();
    await createSession(user.id, { secure });
    audit(user.id, "auth.login");
    return isForm ? redirect(safeNext(next)) : NextResponse.json({ data: { ok: true, next: safeNext(next) } });
  } catch (err) {
    if (isForm) return redirect(`/login?error=${err instanceof RateLimitError ? "rate" : "failed"}`);
    return errorResponse(err);
  }
}
