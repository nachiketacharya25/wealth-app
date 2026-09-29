import { route } from "@/server/api/handler";
import { renewConsent } from "@/server/services/accounts";

export const POST = route(({ userId, params }) => ({ jobs: renewConsent(userId, params.id) }), { limit: [10, 60] });
