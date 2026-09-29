import { NextResponse, type NextRequest } from "next/server";
import { audit } from "@/server/audit/audit";
import { assertSameOrigin, errorResponse } from "@/server/api/handler";
import { destroySession, getSession } from "@/server/security/session";

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const s = await getSession();
    if (s) audit(s.userId, "auth.logout");
    await destroySession();
    return NextResponse.json({ data: { ok: true } });
  } catch (err) {
    return errorResponse(err);
  }
}
