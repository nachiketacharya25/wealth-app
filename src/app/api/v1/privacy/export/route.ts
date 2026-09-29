import { route } from "@/server/api/handler";
import { exportUserData } from "@/server/services/privacy";

export const GET = route(
  ({ userId }) =>
    new Response(JSON.stringify(exportUserData(userId), null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="meridian-export-${new Date().toISOString().slice(0, 10)}.json"`,
        "Cache-Control": "no-store",
      },
    }),
  { raw: true, limit: [5, 300] },
);
