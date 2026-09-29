import { z } from "zod";
import { route } from "@/server/api/handler";
import { deleteManualAsset, revalueAsset } from "@/server/services/assets";

const Body = z.object({ currentValue: z.coerce.number().nonnegative().max(1e12) });

export const PATCH = route(async ({ userId, req, params }) => {
  const { currentValue } = Body.parse(await req.json());
  revalueAsset(userId, params.id, Math.round(currentValue * 100));
  return { ok: true };
}, { limit: [30, 60] });

export const DELETE = route(({ userId, params }) => {
  deleteManualAsset(userId, params.id);
  return { ok: true };
});
