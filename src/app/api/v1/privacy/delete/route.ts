import { z } from "zod";
import { route } from "@/server/api/handler";
import { requestDeletion } from "@/server/services/privacy";

const Body = z.object({ scope: z.enum(["ALL", "TRANSACTIONS", "MANUAL_ASSETS"]), confirm: z.literal("DELETE") });

export const POST = route(async ({ userId, req }) => {
  const { scope } = Body.parse(await req.json());
  return requestDeletion(userId, scope);
}, { limit: [3, 300] });
