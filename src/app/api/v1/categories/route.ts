import { z } from "zod";
import { audit } from "@/server/audit/audit";
import { route } from "@/server/api/handler";
import { repo } from "@/server/repo/repository";
import { randomToken } from "@/server/security/crypto";

export const GET = route(({ userId }) => repo().listCategories(userId));

const Body = z.object({ name: z.string().trim().min(1).max(40), kind: z.enum(["EXPENSE", "INCOME", "TRANSFER"]).default("EXPENSE") });

export const POST = route(async ({ userId, req }) => {
  const b = Body.parse(await req.json());
  const c = repo().addCategory(userId, { id: `cat_${randomToken(6)}`, name: b.name, kind: b.kind, color: "#8b8f98" });
  audit(userId, "category.created", { target: c.id });
  return c;
}, { limit: [20, 60] });
