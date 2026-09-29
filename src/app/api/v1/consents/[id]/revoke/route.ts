import { route } from "@/server/api/handler";
import { revokeConsent } from "@/server/services/accounts";

export const POST = route(async ({ userId, params }) => {
  await revokeConsent(userId, params.id);
  return { ok: true };
}, { limit: [10, 60] });
