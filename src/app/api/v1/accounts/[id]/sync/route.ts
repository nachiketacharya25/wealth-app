import { route } from "@/server/api/handler";
import { startSync } from "@/server/services/accounts";

export const POST = route(({ userId, params }) => startSync(userId, params.id), { limit: [12, 60] });
