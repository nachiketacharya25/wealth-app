import { route } from "@/server/api/handler";
import { auditTrail } from "@/server/services/privacy";

export const GET = route(({ userId }) => auditTrail(userId));
