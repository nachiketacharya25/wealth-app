import { z } from "zod";
import { route } from "@/server/api/handler";
import { netWorthHistory, RANGES } from "@/server/services/networth";

export const GET = route(({ userId, req }) => {
  const range = z.enum(RANGES).parse(req.nextUrl.searchParams.get("range") ?? "1Y");
  return netWorthHistory(userId, range);
});
