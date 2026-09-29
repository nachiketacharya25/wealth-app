import { z } from "zod";
import { route } from "@/server/api/handler";
import { addManualLiability } from "@/server/services/assets";
import { liabilitiesOverview } from "@/server/services/liabilities";

export const GET = route(({ userId }) => liabilitiesOverview(userId));

const Body = z.object({
  name: z.string().trim().min(1).max(80),
  type: z.enum(["HOME_LOAN", "PERSONAL_LOAN", "EDUCATION_LOAN", "VEHICLE_LOAN", "BNPL", "OTHER"]),
  institution: z.string().trim().min(1).max(80),
  principal: z.coerce.number().positive().max(1e10).transform((v) => Math.round(v * 100)),
  interestRatePct: z.coerce.number().min(0).max(60),
  tenureMonths: z.coerce.number().int().min(1).max(480),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  emiDay: z.coerce.number().int().min(1).max(28).default(5),
});

export const POST = route(async ({ userId, req }) => {
  const b = Body.parse(await req.json());
  const fixed = b.type === "BNPL" || b.type === "OTHER";
  return addManualLiability(userId, {
    name: b.name,
    type: b.type,
    institution: b.institution,
    principal: b.principal,
    interestRateBps: Math.round(b.interestRatePct * 100),
    tenureMonths: b.tenureMonths,
    startDate: b.startDate,
    emiDay: b.emiDay,
    outstanding: fixed ? b.principal : undefined,
  });
}, { limit: [20, 60] });
