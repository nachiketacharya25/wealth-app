import { route } from "@/server/api/handler";
import { syncAll } from "@/server/services/accounts";

export const POST = route(({ userId }) => ({ jobs: syncAll(userId) }), { limit: [6, 60] });
