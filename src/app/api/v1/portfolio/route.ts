import { route } from "@/server/api/handler";
import { portfolioDetail } from "@/server/services/portfolio";

export const GET = route(({ userId }) => portfolioDetail(userId));
