import { route } from "@/server/api/handler";
import { disconnectAccount } from "@/server/services/accounts";

export const DELETE = route(async ({ userId, params }) => {
  await disconnectAccount(userId, params.id);
  return { ok: true };
});
