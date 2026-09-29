import { z } from "zod";
import { route } from "@/server/api/handler";
import { spendingAnalytics } from "@/server/services/analytics";

export const GET = route(({ userId, req }) => {
  const months = z.coerce.number().int().min(3).max(36).parse(req.nextUrl.searchParams.get("months") ?? 12);
  return spendingAnalytics(userId, months);
});
