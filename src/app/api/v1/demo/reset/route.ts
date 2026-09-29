import { audit } from "@/server/audit/audit";
import { route } from "@/server/api/handler";
import { repo } from "@/server/repo/repository";

export const POST = route(({ userId }) => {
  repo().resetDemo();
  audit(userId, "demo.reset");
  return { ok: true };
}, { limit: [3, 300] });
