import { route } from "@/server/api/handler";
import { overview } from "@/server/services/overview";

export const GET = route(({ userId }) => overview(userId));
