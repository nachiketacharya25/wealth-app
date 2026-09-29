import { z } from "zod";
import { route } from "@/server/api/handler";
import { updateTransaction } from "@/server/services/transactions";

const Body = z.object({ categoryId: z.string().max(64).optional(), notes: z.string().max(500).optional() });

export const PATCH = route(async ({ userId, req, params }) => updateTransaction(userId, params.id, Body.parse(await req.json())), { limit: [60, 60] });
