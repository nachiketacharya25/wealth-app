import { route } from "@/server/api/handler";
import { accountsOverview } from "@/server/services/accounts";

export const GET = route(({ userId }) => accountsOverview(userId));
